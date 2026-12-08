/**
 * Ache-Swift · Portada Ejecutiva y Hub de Expediente del Paciente
 * Conforme a NOM-004-SSA3-2012 y NOM-024-SSA3-2012
 * 
 * Reglas mandatorias del proyecto:
 * 1. El título muestra estrictamente el nombre del paciente (sin prefijo "Portada de...", ni "Expediente de...").
 * 2. Tabla cronológica descendente de solicitudes y notas previas con resumen de contenido y timestamp.
 * 3. Menú directo de acciones rápidas (Laboratorio, Imagenología, Receta, Nota Evolución, Interconsulta, Consentimiento).
 * 4. Botón directo de "Expediente Completo".
 * 5. Cero emojis en botones y controles interactivos (Zero-Emoji Policy).
 * 6. Redirección automática a la portada tras guardar cualquier formato o nota.
 */
(function (global) {
  'use strict';

  const NOTE_TYPES = [
    { id: 'hc', label: 'Historia clínica', kind: 'nota', desc: 'Expediente completo adultos / general' },
    { id: 'evol', label: 'Nota de evolución', kind: 'nota', desc: 'Seguimiento y revaloración clínica' },
    { id: 'hc_ped', label: 'Historia clínica pediátrica', kind: 'nota', desc: 'Perinatal, vacunas y percentilas' },
    { id: 'hc_rn', label: 'Historia clínica · recién nacido', kind: 'nota', desc: 'Somatometría neonatal, APGAR y tamiz' },
    { id: 'resumen', label: 'Resumen médico', kind: 'nota', desc: 'Síntesis clínica oficial para trámite' },
    { id: 'nota_ingreso', label: 'Nota de ingreso', kind: 'nota', desc: 'Valoración inicial e ingreso hospitalario' },
    { id: 'nota_egreso', label: 'Nota de egreso / alta', kind: 'nota', desc: 'Resumen de estancia y alta hospitalaria' },
    { id: 'nota_quirurgica', label: 'Nota quirúrgica', kind: 'nota', desc: 'ASA, técnica y balance transoperatorio' },
    { id: 'nota_triage', label: 'Evaluación de Triage', kind: 'nota', desc: 'Gravedad, signos vitales y evaluación ABCDE' }
  ];

  const REQUEST_TYPES = [
    { id: 'lab', label: 'Laboratorio clínico', kind: 'solicitud', desc: 'Solicitud y parámetros analíticos' },
    { id: 'imagen', label: 'Imagenología y Rayos X', kind: 'solicitud', desc: 'Estudios de gabinete e interpretación' },
    { id: 'receta', label: 'Receta médica', kind: 'solicitud', desc: 'Prescripción de fármacos e indicaciones' },
    { id: 'interconsulta', label: 'Interconsulta médica', kind: 'solicitud', desc: 'Solicitud a otra especialidad' },
    { id: 'sol_indicaciones', label: 'Indicaciones médicas', kind: 'solicitud', desc: 'Dieta, soluciones IV y fármacos de piso' },
    { id: 'sol_enfermeria', label: 'Hoja de enfermería', kind: 'solicitud', desc: 'Kardex, balance hídrico y cuidados' },
    { id: 'consent_proc', label: 'Consentimiento · procedimiento', kind: 'solicitud', desc: 'Espacios de firma y autorización' },
    { id: 'consent_qx', label: 'Consentimiento · quirúrgico', kind: 'solicitud', desc: 'Cirugía mayor o menor' },
    { id: 'consent_anest', label: 'Consentimiento · anestesia', kind: 'solicitud', desc: 'Sedación y anestesia' },
    { id: 'consent_datos', label: 'Consentimiento · uso de datos', kind: 'solicitud', desc: 'Autorización de tratamiento de datos' },
    { id: 'consent_transfusion', label: 'Consentimiento · transfusión', kind: 'solicitud', desc: 'Transfusión de sangre y hemoderivados' },
    { id: 'consent_alta_voluntaria', label: 'Alta voluntaria / egreso', kind: 'solicitud', desc: 'Deslinde de responsabilidad médica' }
  ];

  const HOSPITAL_FORMAT_IDS = ['sol_indicaciones', 'sol_enfermeria', 'nota_ingreso', 'nota_egreso', 'nota_quirurgica', 'nota_triage'];

  function isHospitalFormatTipo(t) {
    return HOSPITAL_FORMAT_IDS.indexOf(String(t || '')) !== -1;
  }

  const CONSENT_TEMPLATES_ACHE = {
    consent_proc: {
      title: 'CONSENTIMIENTO INFORMADO PARA PROCEDIMIENTO MÉDICO-TERAPÉUTICO',
      acto: 'Realización de procedimiento médico invasivo / terapéutico (curación avanzada, colocación de accesos vasculares, sondeo, punción diagnóstica, endoscopia o infiltración local) según indicación clínica.',
      objetivos: 'Establecer diagnóstico certero, alivio del cuadro agudo, descompresión o administración parenteral directa de medicamentos indispensables para la recuperación del paciente.',
      riesgos: 'Dolor local tolerable, equimosis, sangrado leve autolimitado, reacción adversa local al anestésico o antiséptico, riesgo mínimo de infección en el sitio de punción o manipulación.',
      beneficios: 'Resolución rápida de la sintomatología aguda, obtención de muestras para laboratorio/patología y facilitación de la terapia médica intensiva.',
      alternativas: 'Tratamiento médico conservador o farmacológico oral cuando resulte viable, con conocimiento de un tiempo de respuesta más prolongado.',
      contingencias: 'En caso de sangrado persistente, síncope vasovagal o reacción adversa, el personal médico aplicará medidas inmediatas de hemostasia, oxigenoterapia y soporte hemodinámico.',
      declaracion: 'Declaro que he recibido información clara, suficiente y comprensible sobre el procedimiento indicado, sus beneficios esperados, riesgos inherentes y alternativas. He tenido la oportunidad de hacer preguntas y aclarar todas mis dudas. Otorgo mi consentimiento libre y consciente.'
    },
    consent_qx: {
      title: 'CONSENTIMIENTO INFORMADO PARA INTERVENCIÓN QUIRÚRGICA',
      acto: 'Intervención quirúrgica mayor o menor (abierta, laparoscópica o mínimamente invasiva) de acuerdo con el diagnóstico clínico preoperatorio y plan quirúrgico establecido.',
      objetivos: 'Resolución anatómica y funcional de la patología quirúrgica, resección de tejido lesionado/patológico y prevención de complicaciones graves asociadas a la evolución de la enfermedad.',
      riesgos: 'Infección de herida quirúrgica, hemorragia trans o postoperatoria con posible requerimiento transfusional, formación de hematomas o seromas, dehiscencia de suturas, adherencias peritoneales, trombosis venosa profunda y necesidad de reintervención quirúrgica no planeada.',
      beneficios: 'Curación definitiva o control del cuadro quirúrgico agudo, preservación de la vida y reintegración progresiva a las actividades cotidianas.',
      alternativas: 'Manejo farmacológico o expectante cuando exista indicación, asumiendo el riesgo de progresión o complicación de la patología no intervenida.',
      contingencias: 'Si durante el acto quirúrgico surgieran hallazgos inesperados o complicaciones no previstas que comprometan la salud o la vida del paciente, el cirujano tratante y su equipo quedan plenamente autorizados para efectuar los procedimientos quirúrgicos complementarios que juzguen necesarios.',
      declaracion: 'Habiendo sido informado ampliamente sobre la naturaleza de la cirugía, sus riesgos y secuelas posibles, así como las contingencias que pudiesen presentarse, autorizo al equipo quirúrgico a realizar la intervención programada o de urgencia.'
    },
    consent_anest: {
      title: 'CONSENTIMIENTO INFORMADO DE ANESTESIOLOGÍA Y SEDACIÓN',
      acto: 'Administración de anestesia general balanceada, bloqueo neuroaxial (epidural/raquídeo), bloqueo regional periférico y/o sedación profunda monitoreada para el procedimiento programado.',
      objetivos: 'Garantizar analgesia completa, estabilidad fisiológica, relajación muscular adecuada y confort integral durante la totalidad del procedimiento quirúrgico.',
      riesgos: 'Cefalea postpunción, hipotensión arterial transitoria, náuseas, vómito, dolor de garganta post-intubación, reacción alérgica o idiosincrática a fármacos anestésicos, broncoespasmo, arritmias y riesgo anestésico global estimado según escala ASA.',
      beneficios: 'Permite la ejecución quirúrgica de forma indolora, con control hemodinámico y ventilatorio estricto por médico especialista en Anestesiología.',
      alternativas: 'Técnicas anestésicas alternativas (general vs regional vs sedación local asistida) valoradas previamente en consulta preanestésica.',
      contingencias: 'Manejo avanzado de vía aérea difícil, soporte farmacológico inotrópico/vasopresor, reanimación cardiopulmonar avanzada y traslado a Terapia Intensiva en caso de evento adverso mayor.',
      declaracion: 'El médico anestesiólogo me ha explicado la técnica anestésica seleccionada, sus riesgos y cuidados pre y postoperatorios. Otorgo mi consentimiento para su aplicación y para las modificaciones técnicas requeridas ante cualquier eventualidad.'
    },
    consent_datos: {
      title: 'CONSENTIMIENTO INFORMADO PARA TRATAMIENTO DE DATOS PERSONALES Y CLÍNICOS',
      acto: 'Tratamiento, resguardo digital y transferencia controlada de datos personales sensibles del expediente clínico para fines asistenciales, interconsultas, facturación y dictamen de aseguradoras.',
      objetivos: 'Garantizar la confidencialidad, trazabilidad y continuidad de la atención médica hospitalaria para fines de atención, seguimiento y resguardo del expediente médico.',
      riesgos: 'Ninguno para la integridad física o biológica. La información se encuentra protegida mediante protocolos criptográficos y acceso exclusivo a personal de salud autorizado.',
      beneficios: 'Acceso ágil y seguro de médicos especialistas a su historial clínico, expedición expedita de constancias médicas e informes para trámites de cobertura con aseguradoras.',
      alternativas: 'Solicitar limitación en la transferencia de datos para fines no asistenciales mediante el ejercicio de derechos ARCO ante la Dirección Médica.',
      contingencias: 'En situaciones de urgencia médica donde el paciente no se encuentre en condiciones de consentir, los datos clínicos serán tratados prioritariamente para salvaguardar su vida conforme a la legislación aplicable.',
      declaracion: 'Conozco el Aviso de Privacidad de la institución médica y autorizo el tratamiento y resguardo de mis datos clínicos sensibles exclusivamente para mi atención integral de salud.'
    },
    consent_transfusion: {
      title: 'CONSENTIMIENTO INFORMADO PARA TRANSFUSIÓN DE SANGRE Y HEMODERIVADOS',
      acto: 'Transfusión de hemocomponentes alogénicos (paquete globular, plasma fresco congelado, concentrados plaquetarios o crioprecipitados) conforme a las Guías Clínicas de Medicina Transfusional.',
      objetivos: 'Restablecer la capacidad de transporte de oxígeno en sangre, reponer factores de coagulación deficientes y prevenir o tratar hemorragias masivas.',
      riesgos: 'Reacción febril no hemolítica, reacción alérgica cutánea (urticaria), sobrecarga de volumen circulatorio (TACO), lesión pulmonar aguda asociada a transfusión (TRALI) y riesgo biológico residual extremadamente bajo tras pruebas serológicas normadas.',
      beneficios: 'Corrección oportuna de hipoxemia tisular por anemia aguda o crónica, estabilización hemodinámica y control eficaz del sangrado.',
      alternativas: 'Uso de cristaloides, coloides sintéticos, ácido tranexámico o estimulantes de la eritropoyesis cuando la situación clínica no sea de emergencia extrema.',
      contingencias: 'Interrupción inmediata de la infusión ante el primer signo de reacción adversa, administración de antihistamínicos/corticoides y estudio inmunohematológico urgente de la unidad implicada.',
      declaracion: 'Comprendo la necesidad de la transfusión indicada, los controles de calidad del Banco de Sangre y los riesgos que asumo. Otorgo mi autorización para recibir los hemoderivados indicados.'
    },
    consent_alta_voluntaria: {
      title: 'FORMATO DE ALTA VOLUNTARIA Y DESLINDE DE RESPONSABILIDAD MÉDICA',
      acto: 'Egreso voluntario del establecimiento hospitalario y suspensión de la estancia médica por decisión unilateral del paciente o su representante legal, en contra de la recomendación médica.',
      objetivos: 'Hacer constar la decisión libre y autónoma del paciente o tutor de abandonar el hospital antes de que el médico tratante considere seguro otorgar el alta médica definitiva.',
      riesgos: 'Riesgo inminente de deterioro clínico en domicilio sin monitoreo médico continuo, reaparición de síntomas agudos, retraso en el diagnóstico/tratamiento oportuno, complicaciones graves e inclusive riesgo de muerte evitable intrahospitalariamente.',
      beneficios: 'Traslado al entorno familiar de acuerdo a la voluntad expresa del solicitante.',
      alternativas: 'Permanecer en el hospital hasta completar los estudios paraclínicos, estabilización clínica y alta médica programada con plan terapéutico integral.',
      contingencias: 'Se entrega resumen de egreso y prescripción básica de egreso. El paciente/familiar asume total responsabilidad por las consecuencias que deriven del egreso prematuro, deslindando al hospital y a su personal.',
      declaracion: 'Habiendo sido advertido detalladamente por el médico tratante de los graves riesgos que implica abandonar el hospital en mi estado actual, decido libremente solicitar mi ALTA VOLUNTARIA, deslindando de toda responsabilidad médico-legal al hospital y a su personal.'
    }
  };

  const HOSPITAL_TEMPLATES_ACHE = {
    sol_indicaciones: {
      title: 'HOJA OFICIAL DE INDICACIONES MÉDICAS HOSPITALARIAS',
      fields: [
        { name: 'diagnostico', label: '1. Diagnóstico actual', type: 'text', def: '' },
        { name: 'dieta', label: '2. Régimen nutricional / Dieta', type: 'text', def: 'Dieta blanda / según tolerancia, baja en sodio y grasas, con adecuada hidratación oral.' },
        { name: 'actividad', label: 'Actividad y reposo', type: 'text', def: 'Reposo relativo en cama con cabecera elevada a 30-45 grados. Asistencia al levantarse.' },
        { name: 'solucionesIV', label: '3. Soluciones parenterales / IV', type: 'textarea', def: 'Solución Fisiológica al 0.9% 1000 ml para pasar en 24 horas (infusión continua a 42 ml/h).' },
        { name: 'medicamentos', label: '4. Medicamentos y prescripción hospitalaria', type: 'textarea', def: '1. Paracetamol 1g IV cada 8 horas por razón necesaria de dolor o temperatura > 38°C\n2. Omeprazol 40mg IV cada 24 horas por la mañana' },
        { name: 'cuidadosEnfermeria', label: '5. Cuidados generales de enfermería', type: 'textarea', def: 'Signos vitales por turno. Monitoreo estricto de uresis horaria y balance de líquidos. Vigilar datos de alarma.' },
        { name: 'otrasIndicaciones', label: '6. Otras indicaciones y eventualidades', type: 'textarea', def: 'Reportar eventualidades o cifras tensionales fuera de rango al médico tratante de guardia.' }
      ]
    },
    sol_enfermeria: {
      title: 'HOJA OFICIAL DE ENFERMERÍA Y CUIDADOS HOSPITALARIOS (KARDEX)',
      fields: [
        { name: 'turno', label: '1. Turno asignado', type: 'text', def: 'Matutino (07:00 - 15:00) / Vespertino (15:00 - 22:00) / Nocturno' },
        { name: 'diagnostico', label: 'Diagnóstico clínico', type: 'text', def: '' },
        { name: 'enfermeraNombre', label: 'Enfermera(o) responsable de turno', type: 'text', def: '' },
        { name: 'cuidadosGenerales', label: '2. Cuidados generales y confort', type: 'textarea', def: 'Aseo bucal, baño en cama / regadera, cambios de posición cada 2 horas para prevención de UPP, cuidado de accesos vasculares.' },
        { name: 'controlLiquidos', label: '3. Control y balance de líquidos (ingresos / egresos)', type: 'textarea', def: 'Ingresos por vía oral y soluciones parenterales cuantificados. Egresos: diuresis horaria, drenajes y evacuaciones registradas.' },
        { name: 'notasObservacion', label: '4. Notas de observación y evolución de enfermería', type: 'textarea', def: 'Paciente consciente, orientado, hemodinámicamente estable. Se administran medicamentos según horario sin reacciones adversas.' }
      ]
    },
    nota_ingreso: {
      title: 'NOTA OFICIAL DE VALORACIÓN INICIAL / INGRESO HOSPITALARIO',
      fields: [
        { name: 'motivoIngreso', label: '1. Motivo de ingreso hospitalario', type: 'text', def: 'Ingreso al servicio hospitalario para estudio, estabilización hemodinámica y tratamiento integral.' },
        { name: 'resumenPadecimiento', label: '2. Resumen del padecimiento actual', type: 'textarea', def: 'Inicia su padecimiento actual horas previas a su arribo con sintomatología aguda, motivo por el cual acude a esta unidad hospitalaria.' },
        { name: 'exploracionFisica', label: '3. Exploración física al ingreso', type: 'textarea', def: 'Habitus exterior acorde a edad cronológica, consciente, orientado. Signos vitales estables. Tórax y abdomen sin compromiso agudo.' },
        { name: 'diagnosticoIngreso', label: '4. Diagnóstico(s) de ingreso (CIE-10)', type: 'text', def: '' },
        { name: 'planManejo', label: '5. Plan de manejo inicial y hospitalización', type: 'textarea', def: 'Hospitalización en cama asignada, toma de estudios de laboratorio e imagen de control, inicio de esquema parenteral y vigilancia estrecha.' },
        { name: 'pronostico', label: '6. Pronóstico', type: 'text', def: 'Reservado a evolución' }
      ]
    },
    nota_egreso: {
      title: 'NOTA OFICIAL DE EGRESO Y ALTA HOSPITALARIA',
      fields: [
        { name: 'motivoEgreso', label: '1. Motivo / condición al alta', type: 'text', def: 'Máxima mejoría clínica / Alta médica por evolución satisfactoria.' },
        { name: 'diasEstancia', label: 'Días de estancia hospitalaria', type: 'text', def: '1 día' },
        { name: 'diagnosticoFinal', label: '2. Diagnóstico(s) final(es) de egreso', type: 'text', def: '' },
        { name: 'resumenEstancia', label: '3. Resumen clínico de la estancia hospitalaria', type: 'textarea', def: 'Durante su internamiento el paciente recibió manejo médico hospitalario integral, presentando resolución de su cuadro y estabilidad en sus constantes vitales.' },
        { name: 'procedimientos', label: '4. Procedimientos realizados', type: 'textarea', def: 'Manejo médico integral y estabilización hemodinámica.' },
        { name: 'medicamentosAlta', label: '5. Medicamentos prescritos al alta', type: 'textarea', def: 'Se expide receta médica institucional adjunta con medicamentos orales por los días indicados.' },
        { name: 'recomendacionesGenerales', label: '6. Indicaciones generales y cuidados en casa', type: 'textarea', def: 'Reposo relativo en domicilio, dieta blanda rica en líquidos y evitar esfuerzos físicos pesados.' },
        { name: 'datosAlarma', label: '7. Datos de alarma y cita de seguimiento', type: 'textarea', def: 'Acudir de inmediato al servicio de Urgencias en caso de fiebre > 38.3°C, dolor persistente, sangrado o dificultad para respirar. Cita de control en 7 días.' }
      ]
    },
    nota_quirurgica: {
      title: 'NOTA OFICIAL QUIRÚRGICA Y DE PROCEDIMIENTOS',
      fields: [
        { name: 'tipoNota', label: '1. Tipo de nota quirúrgica', type: 'text', def: 'Nota Preoperatoria / Transoperatoria / Postquirúrgica Inmediata' },
        { name: 'clasificacionAsa', label: 'Clasificación de riesgo ASA', type: 'text', def: 'ASA II — Paciente con patología sistémica leve y controlada' },
        { name: 'tipoAnestesia', label: 'Tipo de anestesia empleada', type: 'text', def: 'Anestesia General Balanceada / Bloqueo Regional Neuroaxial' },
        { name: 'procedimientoProgramado', label: '2. Procedimiento quirúrgico programado y realizado', type: 'text', def: '' },
        { name: 'diagnosticoPreoperatorio', label: '3. Diagnóstico preoperatorio', type: 'text', def: '' },
        { name: 'diagnosticoPostoperatorio', label: 'Diagnóstico postoperatorio', type: 'text', def: '' },
        { name: 'cirujano', label: '4. Cirujano(a) principal', type: 'text', def: '' },
        { name: 'ayudantes', label: 'Ayudante(s) / Anestesiólogo', type: 'text', def: '' },
        { name: 'hallazgosQuirurgicos', label: '5. Hallazgos transoperatorios y técnica', type: 'textarea', def: 'Identificación de planos anatómicos, disección atraumática, hemostasia adecuada.' },
        { name: 'sangradoAproximado', label: '6. Sangrado aproximado', type: 'text', def: '50 ml (mínimo)' },
        { name: 'gasasCompresas', label: 'Cuenta de gasas y compresas', type: 'text', def: 'Cuenta de gasas, compresas e instrumental reportada completa.' },
        { name: 'incidentes', label: 'Incidentes / accidentes', type: 'text', def: 'Sin incidentes ni accidentes transoperatorios.' },
        { name: 'planPostoperatorio', label: '7. Plan de manejo postquirúrgico', type: 'textarea', def: 'Vigilancia en recuperación, analgesia IV, control de signos vitales y herida quirúrgica.' }
      ]
    },
    nota_triage: {
      title: 'EVALUACIÓN CLÍNICA INICIAL DE TRIAGE',
      fields: [
        { name: 'nivelUrgencia', label: '1. Nivel de urgencia / Gravedad Triage', type: 'text', def: 'Nivel III — Urgencia Relativa / Código Amarillo' },
        { name: 'destinoAsignado', label: 'Área de atención asignada', type: 'text', def: 'Consultorio de Urgencias / Área de Observación' },
        { name: 'motivoConsultaTriage', label: '2. Motivo de consulta en recepción', type: 'textarea', def: 'Paciente acude al servicio de urgencias por sintomatología aguda para valoración y clasificación médica.' },
        { name: 'evaluacionPrimaria', label: '3. Evaluación primaria (ABCDE)', type: 'textarea', def: 'Vía aérea permeable, adecuada mecánica ventilatoria, pulsos simétricos, estado de alerta íntegro.' }
      ]
    }
  };

  const STATUS = {
    borrador: { label: 'Sin confirmar', cls: 'st-borrador' },
    confirmado: { label: 'Confirmado', cls: 'st-confirmado' },
    revision: { label: 'En revisión', cls: 'st-revision' },
    firmado: { label: 'Firmado (médico)', cls: 'st-firmado' },
    publicado: { label: 'Publicado', cls: 'st-pub' },
    impreso: { label: 'Impreso', cls: 'st-imp' }
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function toast(msg) {
    if (typeof global.toast === 'function') global.toast(msg);
  }

  function normKey(s) {
    return String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
  }

  function isConsentTipo(tipo) {
    return String(tipo || '').indexOf('consent') === 0 ||
      String(tipo || '') === 'consentimiento_informado';
  }

  function resolveDocTipo(item) {
    if (!item) return 'hc';
    const d = item.data || {};
    if (d._doc_tipo === 'nota_evolucion' || item.tipo === 'Nota evol.' || item.tipo === 'Evol') return 'evol';
    if (d._doc_tipo === 'solicitud_laboratorio' || item.tipo === 'Laboratorio' || item.tipo === 'Lab') return 'lab';
    if (d._doc_tipo === 'solicitud_imagenologia' || item.tipo === 'Imagenología' || item.tipo === 'Imagen') return 'imagen';
    if (d._doc_tipo === 'receta_medica' || item.tipo === 'Receta' || item.tipo === 'Receta médica') return 'receta';
    if (d._doc_tipo === 'interconsulta_medica' || /interconsulta/i.test(item.tipo || '')) return 'interconsulta';
    if (d._doc_tipo === 'historia_clinica_pediatrica' || d._doc_tipo === 'historia_clinica_ped' || item.tipo === 'HC ped' || item.tipo === 'HC Ped.') return 'hc_ped';
    if (d._doc_tipo === 'historia_clinica_rn' || item.tipo === 'HC RN') return 'hc_rn';
    if (d._doc_tipo === 'resumen_medico' || item.tipo === 'Resumen') return 'resumen';
    if (d._doc_tipo === 'consentimiento_informado' || isConsentTipo(d._consent_kind || d._doc_tipo)) {
      return d._consent_kind || 'consent_proc';
    }
    if (isHospitalFormatTipo(d._doc_tipo)) {
      return d._doc_tipo;
    }
    if (d._doc_tipo === 'historia_clinica') return 'hc';
    if (item.tipo === 'HC') return 'hc';
    return 'hc';
  }

  function labelForTipo(tipoId, item) {
    const all = NOTE_TYPES.concat(REQUEST_TYPES);
    const hit = all.find(function (t) { return t.id === tipoId; });
    if (hit) return hit.label;
    if (item && item.tipo) return item.tipo;
    return 'Documento clínico';
  }

  function kindForTipo(tipoId) {
    if (NOTE_TYPES.some(function (t) { return t.id === tipoId; })) return 'nota';
    return 'solicitud';
  }

  function resolveStatus(item) {
    if (!item) return 'borrador';
    const st = item.estado || (item.creacionConfirmada ? 'confirmado' : 'borrador');
    if (STATUS[st]) return st;
    return item.creacionConfirmada ? 'confirmado' : 'borrador';
  }

  function formatTimestamp(item) {
    const raw = item.fecha ||
      (item.data && (item.data.fecha_hc || item.data.ne_fecha || item.data.ic_fecha_hora || item.data.ci_fecha || item.data.fecha)) ||
      item.updatedAt || item.createdAt || '';
    let ts = Number(item.id);
    if (ts > 1e12) {
      try {
        const d = new Date(ts);
        if (!isNaN(d.getTime())) {
          return d.toLocaleString('es-MX', {
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit'
          });
        }
      } catch (e) {}
    }
    if (typeof global.formatearFechaEmisionDetallada === 'function') {
      return global.formatearFechaEmisionDetallada(raw, item.id);
    }
    return String(raw || 'Reciente');
  }

  function extractContentSummary(item) {
    const d = item.data || {};
    const parts = [];
    const dx = String(item.dx || d.dx || d.ne_dx || d.ic_diagnostico || d.rm_dx || d.ci_procedimiento || '').trim();
    if (dx) {
      parts.push('<strong>Dx:</strong> ' + esc(dx.slice(0, 90)));
    }
    const tipoId = resolveDocTipo(item);
    if (tipoId === 'lab') {
      const estudios = d.lab || d.estudios || d.lab_estudios || '';
      if (estudios) parts.push('<strong>Estudios:</strong> ' + esc(String(estudios).slice(0, 100)));
      if (d.labNotas || d.notas || d.lab_indicaciones) parts.push('<strong>Indicaciones:</strong> ' + esc(String(d.labNotas || d.notas || d.lab_indicaciones).slice(0, 80)));
      if (d.aux_estado === 'completado' || d.aux_resultado_texto) {
        parts.push('<span style="display:inline-block;background:#dcfce7;color:#166534;border:1px solid #86efac;padding:1px 7px;border-radius:999px;font-size:10px;font-weight:800;">Resultado disponible</span> ' + esc(String(d.aux_resultado_texto || '').slice(0, 90)));
      }
    } else if (tipoId === 'imagen') {
      const estudios = d.imaging || d.estudios || d.img_estudios || '';
      if (estudios) parts.push('<strong>Estudios:</strong> ' + esc(String(estudios).slice(0, 100)));
      if (d.interpretacion || d.aux_resultado_texto) {
        parts.push('<span style="display:inline-block;background:#dcfce7;color:#166534;border:1px solid #86efac;padding:1px 7px;border-radius:999px;font-size:10px;font-weight:800;">Resultado disponible</span> ' + esc(String(d.interpretacion || d.aux_resultado_texto).slice(0, 90)));
      }
    } else if (tipoId === 'receta') {
      const rx = d.receta || d.medicamentos || d.plan || '';
      if (rx) parts.push('<strong>Prescripción:</strong> ' + esc(String(rx).slice(0, 120)));
    } else if (tipoId === 'evol') {
      const subj = d.subjetivo || d.ne_evolucion || d.padecimiento || '';
      if (subj) parts.push('<strong>Evolución:</strong> ' + esc(String(subj).slice(0, 90)));
      if (d.ne_plan || d.plan) parts.push('<strong>Plan:</strong> ' + esc(String(d.ne_plan || d.plan).slice(0, 80)));
    } else if (tipoId === 'interconsulta') {
      if (d.ic_servicio_interconsultado) parts.push('<strong>Servicio:</strong> ' + esc(d.ic_servicio_interconsultado));
      if (d.ic_resumen_clinico) parts.push('<strong>Motivo:</strong> ' + esc(String(d.ic_resumen_clinico).slice(0, 90)));
    } else if (isConsentTipo(tipoId)) {
      if (d.ci_procedimiento) parts.push('<strong>Acto médico:</strong> ' + esc(String(d.ci_procedimiento).slice(0, 90)));
      if (d.ci_riesgos) parts.push('<strong>Riesgos:</strong> ' + esc(String(d.ci_riesgos).slice(0, 70)));
    } else {
      const pad = d.padecimiento || d.motivo || d.plan || '';
      if (pad) parts.push('<strong>Detalle:</strong> ' + esc(String(pad).slice(0, 110)));
    }
    return parts.length ? parts.join(' · ') : '<span style="color:#94a3b8;">Documentación clínica registrada.</span>';
  }

  function resolveGroup(patientKey) {
    if (!patientKey) return null;
    const keyStr = String(patientKey);
    const want = normKey(patientKey);
    let group = null;

    try {
      const groups = typeof global.getPacientesAgrupados === 'function' ? global.getPacientesAgrupados() : [];
      const g = groups.find(function (x) {
        return x.key === patientKey ||
          normKey(x.key) === want ||
          normKey(x.nombre) === want ||
          (x.docs && x.docs.some(function (d) { return String(d.id) === keyStr; }));
      });
      if (g) group = { key: g.key, nombre: g.nombre, items: (g.docs || g.items || []).slice() };
    } catch (e) {}

    if (!group || !group.items || !group.items.length) {
      try {
        const hist = typeof global.getHistorial === 'function' ? global.getHistorial() : [];
        let byDocId = null;
        const directMatches = [];
        for (let i = 0; i < hist.length; i++) {
          const h = hist[i];
          if (!h) continue;
          if (!byDocId && String(h.id) === keyStr) byDocId = h;
          const canon = typeof global.computeCanonicalPatientGroupKey === 'function' ? global.computeCanonicalPatientGroupKey(h) : '';
          const k = h.patientKey || (typeof global.patientKeyFromNombre === 'function' ? global.patientKeyFromNombre(h.nombre) : '');
          if (canon === keyStr || normKey(canon) === want || normKey(k) === want || normKey(h.nombre) === want) {
            directMatches.push(h);
          }
        }
        let items = directMatches;
        if (byDocId && !items.length) {
          const targetNom = normKey(byDocId.nombre);
          const targetKey = normKey(byDocId.patientKey || (typeof global.patientKeyFromNombre === 'function' ? global.patientKeyFromNombre(byDocId.nombre) : ''));
          items = hist.filter(function (h) {
            if (!h) return false;
            const k = h.patientKey || (typeof global.patientKeyFromNombre === 'function' ? global.patientKeyFromNombre(h.nombre) : '');
            return normKey(h.nombre) === targetNom || (targetKey && normKey(k) === targetKey);
          });
        }
        if (items.length) {
          items.sort(function (a, b) { return (Number(b.id) || 0) - (Number(a.id) || 0); });
          group = { key: items[0].patientKey || patientKey, nombre: items[0].nombre, items: items };
        }
      } catch (e2) {}
    }

    if (group && group.items) {
      group.items.sort(function (a, b) { return (Number(b.id) || 0) - (Number(a.id) || 0); });
    }
    return group;
  }

  function pickFicha(items) {
    const latest = items[0] || {};
    const d = latest.data || {};
    const nombre = latest.nombre || d.nombre ||
      [d.apellido_paterno, d.apellido_materno, d.nombres].filter(Boolean).join(' ') || 'Paciente';
    return {
      nombre: nombre,
      edad: d.edad || latest.edad || '',
      genero: d.genero || latest.genero || '',
      fnac: d.fnac || '',
      curp: d.curp || '',
      tel: d.tel || '',
      correo: d.correo || '',
      direccion: d.direccion || '',
      expediente: d.expediente || latest.aseguradora || '',
      aseguradora: d.aseguradora || latest.aseguradora || 'Particular',
      alergias: d.alergias_lista || d.alergias || '',
      n_siniestro: d.n_siniestro || '',
      n_poliza: d.n_poliza || '',
      modalidad: d.modalidad || (d.hospitalizado ? 'Hospitalizado' : 'Ambulatorio'),
      cama: d.cama || d.camaLabel || '',
      ta: d.ta || d.pa || d.sv_ta || '',
      fc: d.fc || d.sv_fc || '',
      fr: d.fr || d.sv_fr || '',
      temp: d.temp || d.sv_temp || '',
      satO2: d.satO2 || d.sato2 || d.sv_sat || '',
      peso: d.peso || '',
      talla: d.talla || ''
    };
  }

  function statusBadgeHtml(st) {
    const meta = STATUS[st] || STATUS.borrador;
    return '<span class="exp-status ' + meta.cls + '">' + esc(meta.label) + '</span>';
  }

  function renderFichaHtml(ficha, nDocs) {
    function cell(label, val) {
      if (!val) return '';
      return '<div class="exp-id-cell"><span class="exp-id-lab">' + esc(label) + '</span><span class="exp-id-val">' + esc(val) + '</span></div>';
    }

    const hasVitals = ficha.ta || ficha.fc || ficha.temp || ficha.satO2;
    const vitalsHtml = hasVitals ? (
      '<div class="exp-vitals-strip">' +
      '<span class="exp-vitals-title">Signos Vitales:</span> ' +
      (ficha.ta ? '<span><b>T/A:</b> ' + esc(ficha.ta) + '</span>' : '') +
      (ficha.fc ? '<span><b>FC:</b> ' + esc(ficha.fc) + ' bpm</span>' : '') +
      (ficha.fr ? '<span><b>FR:</b> ' + esc(ficha.fr) + ' rpm</span>' : '') +
      (ficha.temp ? '<span><b>Temp:</b> ' + esc(ficha.temp) + ' °C</span>' : '') +
      (ficha.satO2 ? '<span><b>SatO₂:</b> ' + esc(ficha.satO2) + '%</span>' : '') +
      (ficha.peso ? '<span><b>Peso:</b> ' + esc(ficha.peso) + ' kg</span>' : '') +
      (ficha.talla ? '<span><b>Talla:</b> ' + esc(ficha.talla) + (String(ficha.talla).toLowerCase().indexOf('cm') !== -1 ? '' : ' cm') + '</span>' : '') +
      '</div>'
    ) : '';

    return (
      '<div class="exp-id-card">' +
      '<div class="exp-id-topbar">' +
      '<div class="exp-id-name">' + esc(ficha.nombre) + '</div>' +
      '<div class="exp-id-badges">' +
      '<span class="exp-modalidad-badge">' + esc(ficha.modalidad) + '</span>' +
      (ficha.cama ? '<span class="exp-cama-badge">Cama: ' + esc(ficha.cama) + '</span>' : '') +
      '</div>' +
      '</div>' +
      '<div class="exp-id-grid">' +
      cell('Edad', ficha.edad ? (global.AcheClinicalFormat && typeof global.AcheClinicalFormat.formatAgeYears === 'function' ? global.AcheClinicalFormat.formatAgeYears(ficha.edad) : (function(e){ var n = String(e).match(/^(\d+(?:\.\d+)?)\s*(?:a[ñn]os?)?$/i); if (n) return Number(n[1]) === 1 ? '1 año' : (n[1] + ' años'); return String(e).toLowerCase().includes('año') ? e : (e + ' años'); })(ficha.edad)) : '') +
      cell('Sexo', ficha.genero) +
      cell('F. nacimiento', ficha.fnac) +
      cell('CURP', ficha.curp) +
      cell('Teléfono', ficha.tel) +
      cell('Expediente', ficha.expediente) +
      cell('Aseguradora', ficha.aseguradora) +
      (ficha.alergias ? '<div class="exp-id-cell alert"><span class="exp-id-lab">Alergias</span><span class="exp-id-val alert-text">' + esc(ficha.alergias) + '</span></div>' : cell('Alergias', 'Negadas')) +
      cell('Órdenes / Docs', String(nDocs)) +
      '</div>' +
      vitalsHtml +
      (ficha.direccion ? '<div class="exp-id-dir"><b>Domicilio:</b> ' + esc(ficha.direccion) + '</div>' : '') +
      '</div>'
    );
  }

  function renderPicker(kind) {
    const list = kind === 'nota' ? NOTE_TYPES : REQUEST_TYPES;
    const title = kind === 'nota' ? 'Seleccione el tipo de nota a redactar' : 'Seleccione el formato de solicitud requerida';
    return (
      '<div class="exp-picker" data-picker="' + kind + '">' +
      '<div class="exp-picker-title">' + esc(title) + '</div>' +
      '<div class="exp-picker-grid">' +
      list.map(function (t) {
        return (
          '<button type="button" class="exp-picker-btn" data-new-tipo="' + esc(t.id) + '">' +
          '<span class="exp-picker-lab">' + esc(t.label) + '</span>' +
          '<span class="exp-picker-desc">' + esc(t.desc) + '</span>' +
          '</button>'
        );
      }).join('') +
      '</div>' +
      '</div>'
    );
  }

  function renderTablaCronologicaHtml(items) {
    if (!items.length) {
      return (
        '<div class="exp-empty">' +
        '<p style="margin:0;font-weight:700;">Sin solicitudes ni notas previas registradas.</p>' +
        '<p style="margin:4px 0 0;font-size:12px;color:#94a3b8;">Utilice la barra superior para capturar la primera solicitud o nota del paciente.</p>' +
        '</div>'
      );
    }

    return (
      '<div class="exp-table-wrap">' +
      '<table class="exp-table">' +
      '<thead>' +
      '<tr>' +
      '<th style="width:140px;">Fecha y Hora</th>' +
      '<th style="width:175px;">Documento</th>' +
      '<th>Resumen de Contenido</th>' +
      '<th style="width:160px;text-align:right;">Acciones</th>' +
      '</tr>' +
      '</thead>' +
      '<tbody>' +
      items.map(function (item) {
        const tipoId = resolveDocTipo(item);
        const kind = kindForTipo(tipoId);
        const name = labelForTipo(tipoId, item);
        const ts = formatTimestamp(item);
        const st = resolveStatus(item);
        const kindLab = kind === 'nota' ? 'Nota' : 'Solicitud';
        const id = String(item.id);
        const isConsent = isConsentTipo(tipoId) || (item.data && item.data._doc_tipo === 'consentimiento_informado');
        const summary = extractContentSummary(item);

        return (
          '<tr class="exp-table-row" data-doc-id="' + esc(id) + '">' +
          '<td class="exp-td-time">' +
          '<time class="exp-time-main">' + esc(ts) + '</time>' +
          '</td>' +
          '<td class="exp-td-doc">' +
          '<div class="exp-doc-badge-wrap">' +
          '<span class="exp-doc-kind kind-' + kind + '">' + kindLab + '</span>' +
          statusBadgeHtml(st) +
          '</div>' +
          '<span class="exp-doc-name">' + esc(name) +
          (isConsent ? ' <span class="exp-consent-tag">Firma</span>' : '') +
          '</span>' +
          '</td>' +
          '<td class="exp-td-summary">' +
          '<div class="exp-summary-text">' + summary + '</div>' +
          '</td>' +
          '<td class="exp-td-actions">' +
          '<button type="button" class="btn-ui soft-blue btn-table-act" data-act="open" data-id="' + esc(id) + '" title="Abrir y editar documento">Abrir</button>' +
          '<button type="button" class="btn-ui soft-teal btn-table-act" data-act="print" data-id="' + esc(id) + '" title="Imprimir formato oficial">Imprimir</button>' +
          (st === 'firmado' || st === 'publicado'
            ? '<button type="button" class="btn-ui muted btn-table-act" data-act="addendum" data-id="' + esc(id) + '" title="Anexar nota aclaratoria al documento firmado">Aclaratoria</button>'
            : '') +
          '<button type="button" class="btn-ui soft-red btn-table-act" data-act="delete" data-id="' + esc(id) + '" title="Eliminar solicitud o documento creado">Eliminar</button>' +
          '</td>' +
          '</tr>'
        );
      }).join('') +
      '</tbody>' +
      '</table>' +
      '</div>'
    );
  }

  var _lastHubDismissedAt = 0;

  function openHub(patientKey, opts) {
    opts = opts || {};
    // Proteger únicamente contra reapertura automática involuntaria si el usuario acaba de cerrar el hub
    if (opts.auto && Date.now() - _lastHubDismissedAt < 3500) {
      return;
    }
    const group = resolveGroup(patientKey);
    if (!group || !group.items || !group.items.length) {
      toast('Paciente no encontrado o sin expedientes');
      return;
    }
    const modal = document.getElementById('paciente_expedientes_modal');
    const body = document.getElementById('exp_hub_body');
    const title = document.getElementById('paciente_modal_nombre');
    const meta = document.getElementById('paciente_modal_meta');
    if (!modal || !body) {
      toast('No se pudo abrir el expediente');
      return;
    }

    modal.dataset.activeKey = String(group.key || patientKey);
    global.selectedPatientKey = group.key || patientKey;

    const ficha = pickFicha(group.items);
    // Regla estricta: Únicamente el nombre del paciente, sin prefijo "Portada de..."
    if (title) title.textContent = ficha.nombre;
    if (meta) meta.textContent = 'Historial cronológico de órdenes, solicitudes y notas · Control clínico directo';

    body.innerHTML =
      renderFichaHtml(ficha, group.items.length) +
      '<div class="exp-actions-container">' +
      '<div class="exp-actions-label">Nueva Orden / Formato Clínico</div>' +
      '<div class="exp-quick-grid">' +
      '<button type="button" class="exp-quick-btn qb-lab" data-quick="lab">' +
      '<span class="qb-title">Laboratorio</span>' +
      '<span class="qb-sub">Solicitud y biometría</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-img" data-quick="imagen">' +
      '<span class="qb-title">Imagenología</span>' +
      '<span class="qb-sub">Rayos X / TAC / USG</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-rx" data-quick="receta">' +
      '<span class="qb-title">Receta Médica</span>' +
      '<span class="qb-sub">Medicamentos e indicación</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-evol" data-quick="evol">' +
      '<span class="qb-title">Nota Evolución</span>' +
      '<span class="qb-sub">Seguimiento hospitalario</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-ic" data-quick="interconsulta">' +
      '<span class="qb-title">Interconsulta</span>' +
      '<span class="qb-sub">A otra especialidad</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-proc" data-quick="consent_proc">' +
      '<span class="qb-title">Consentimiento</span>' +
      '<span class="qb-sub">6 plantillas · 4 firmas</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-full-hc" data-quick="hc">' +
      '<span class="qb-title">Expediente Completo</span>' +
      '<span class="qb-sub">Historia clínica integral</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-hosp" data-quick="sol_indicaciones" style="background:#1e3a8a;color:#fff;">' +
      '<span class="qb-title">Indicaciones</span>' +
      '<span class="qb-sub">Órdenes de piso</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-hosp" data-quick="sol_enfermeria" style="background:#0f766e;color:#fff;">' +
      '<span class="qb-title">Enfermería</span>' +
      '<span class="qb-sub">Kardex y líquidos</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-hosp" data-quick="nota_ingreso" style="background:#0369a1;color:#fff;">' +
      '<span class="qb-title">Nota Ingreso</span>' +
      '<span class="qb-sub">Valoración inicial</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-hosp" data-quick="nota_egreso" style="background:#334155;color:#fff;">' +
      '<span class="qb-title">Egreso / Alta</span>' +
      '<span class="qb-sub">Resumen de estancia</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-hosp" data-quick="nota_quirurgica" style="background:#4338ca;color:#fff;">' +
      '<span class="qb-title">Nota Quirúrgica</span>' +
      '<span class="qb-sub">ASA y balance</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-hosp" data-quick="nota_triage" style="background:#b45309;color:#fff;">' +
      '<span class="qb-title">Triage</span>' +
      '<span class="qb-sub">Gravedad y ABCDE</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-cargo" data-hub-cargo="1" style="border-color:#cbd5e1;background:#f8fafc;">' +
      '<span class="qb-title">Agregar Cargo</span>' +
      '<span class="qb-sub">Consulta o servicio a caja</span>' +
      '</button>' +
      '</div>' +
      '</div>' +
      '<div id="exp_picker_slot"></div>' +
      '<div class="exp-table-header-bar">' +
      '<h4 class="exp-list-title">Historial Cronológico de Solicitudes y Notas</h4>' +
      '<span class="exp-count-badge">' + group.items.length + ' registro' + (group.items.length === 1 ? '' : 's') + '</span>' +
      '</div>' +
      '<div id="exp_lista_slot">' + renderTablaCronologicaHtml(group.items) + '</div>';

    bindHubEvents(modal, group);

    modal.style.display = 'flex';
    modal.removeAttribute('hidden');
    modal.classList.add('show');
    document.body.classList.add('modal-open');
    if (typeof global.setOverlayOpen === 'function') {
      try { global.setOverlayOpen('paciente_expedientes_modal', true); } catch (e) {}
    }
  }

  var _activeHubKey = null;
  var _activeHubLatestId = null;

  function bindHubEvents(modal, group) {
    _activeHubKey = group.key || modal.dataset.activeKey;
    _activeHubLatestId = (group && group.items && group.items[0] && group.items[0].id) || null;

    const body = document.getElementById('exp_hub_body');
    if (!body || body._expHubDelegated) return;
    body._expHubDelegated = true;

    body.addEventListener('click', async function (ev) {
      const target = ev.target;
      if (!target || !target.closest) return;

      const quickBtn = target.closest('[data-quick]');
      if (quickBtn && body.contains(quickBtn)) {
        const tipo = quickBtn.getAttribute('data-quick');
        if (_activeHubKey) startNewFromHub(_activeHubKey, tipo);
        return;
      }

      const cargoBtn = target.closest('[data-hub-cargo]');
      if (cargoBtn && body.contains(cargoBtn)) {
        const latestId = _activeHubLatestId;
        if (!latestId) return;
        const ask = typeof global.achePrompt === 'function' ? global.achePrompt : null;
        if (!ask) return;
        const concepto = await ask('Capture el concepto y el importe numérico separados por coma (formato: Concepto, Monto):', {
          title: 'Registrar Cargo a Cuenta del Paciente',
          label: 'Concepto y monto (MXN)',
          defaultValue: 'Consulta médica, 800',
          confirmText: 'Registrar Cargo',
          cancelText: 'Cancelar'
        });
        if (!concepto || !String(concepto).trim()) return;
        const parts = String(concepto).split(',');
        const desc = (parts[0] || 'Servicio médico').trim();
        const monto = parseFloat((parts[1] || '0').replace(/[^0-9.]/g, '')) || 0;
        try {
          const hist = typeof global.getHistorial === 'function' ? global.getHistorial() : [];
          const idx = hist.findIndex(function (h) { return String(h.id) === String(latestId); });
          if (idx >= 0) {
            hist[idx].data = Object.assign({}, hist[idx].data || {});
            const prevCargos = Array.isArray(hist[idx].data.cargos_servicios) ? hist[idx].data.cargos_servicios.slice() : [];
            prevCargos.push({ id: 'srv_' + Date.now(), descripcion: desc, precio: monto, fecha: new Date().toISOString() });
            hist[idx].data.cargos_servicios = prevCargos;
            if (typeof global.setHistorialActivo === 'function') global.setHistorialActivo(hist);
            if (typeof global.syncPatientToCloud === 'function') global.syncPatientToCloud(hist[idx]);
            if (typeof global.refreshPatientPanel === 'function') global.refreshPatientPanel();
            toast('Cargo registrado en la cuenta del paciente: ' + desc + ' ($' + monto.toFixed(2) + ')');
          }
        } catch (e) {
          console.error(e);
        }
        return;
      }

      const actBtn = target.closest('[data-act]');
      if (actBtn && body.contains(actBtn)) {
        ev.stopPropagation();
        const act = actBtn.getAttribute('data-act');
        const id = actBtn.getAttribute('data-id');
        if (act === 'open') {
          openDoc(id);
        } else if (act === 'print') {
          printDoc(id);
        } else if (act === 'addendum') {
          if (global.AcheHIS && typeof global.AcheHIS.agregarNotaAclaratoria === 'function') {
            const k = _activeHubKey;
            global.AcheHIS.agregarNotaAclaratoria(id).then(function () { if (k) openHub(k, { userInitiated: true }); });
          }
        } else if (act === 'delete') {
          deleteDocFromHub(id, _activeHubKey);
        }
        return;
      }

      const row = target.closest('.exp-table-row');
      if (row && body.contains(row) && !target.closest('button')) {
        const id = row.getAttribute('data-doc-id');
        if (id) openDoc(id);
      }
    });
  }

  async function deleteDocFromHub(id, patientKey) {
    try {
      if (typeof global.eliminarDocumentoOTrabajoPaciente === 'function') {
        const deleted = await global.eliminarDocumentoOTrabajoPaciente(id, { refreshHubKey: patientKey });
        if (deleted) {
          const histAfter = typeof global.getHistorial === 'function' ? global.getHistorial() : [];
          const stillHas = histAfter.some(function (h) {
            const canon = typeof global.computeCanonicalPatientGroupKey === 'function' ? global.computeCanonicalPatientGroupKey(h) : '';
            const k = h.patientKey || (typeof global.patientKeyFromNombre === 'function' ? global.patientKeyFromNombre(h.nombre) : '');
            return String(canon) === String(patientKey || '') || String(k) === String(patientKey || '');
          });
          if (stillHas) openHub(patientKey, { userInitiated: true });
          else closeHub();
        }
        return;
      }
      const msg = '¿Eliminar esta solicitud o documento creado del expediente?\n\nSe enviará a la papelera durante 30 días.';
      const confirmed = typeof global.acheConfirm === 'function'
        ? await global.acheConfirm(msg, { title: 'Eliminar documento o solicitud', confirmText: 'Eliminar', cancelText: 'Cancelar', danger: true })
        : false;
      if (!confirmed) return;
      if (typeof global.moverExpedientesAPapelera === 'function') {
        global.moverExpedientesAPapelera([id], 'solicitud_eliminada');
      }
      if (String(global.currentDocHistorialId || '') === String(id)) {
        global.currentDocHistorialId = null;
      }
      if (typeof global.refreshPatientPanel === 'function') global.refreshPatientPanel();
      if (typeof global.renderHistorial === 'function') global.renderHistorial();
      openHub(patientKey, { userInitiated: true });
      toast('Solicitud o documento enviado a la papelera');
    } catch (e) {
      console.error('deleteDocFromHub', e);
      toast('No se pudo eliminar el documento');
    }
  }

  function openDoc(id) {
    closeHub();
    try {
      const hist = typeof global.getHistorial === 'function' ? global.getHistorial() : [];
      const entry = hist.find(function (h) { return String(h.id) === String(id); });
      if (entry && entry.data && entry.data._doc_tipo === 'consentimiento_informado') {
        openConsentEditor(entry);
        return;
      }
      if (entry && entry.data && isHospitalFormatTipo(entry.data._doc_tipo)) {
        openHospitalFormatEditor(entry);
        return;
      }
      if (entry && entry.data && entry.data._doc_tipo === 'solicitud_laboratorio') {
        if (typeof global.setDocMode === 'function') global.setDocMode('lab', true);
        if (typeof global.setFormData === 'function') global.setFormData(entry.data);
        global.currentDocHistorialId = entry.id;
        global.selectedPatientKey = entry.patientKey || '';
        const pLab = document.getElementById('doc_lab');
        if (pLab) {
          const est = pLab.querySelector('[name="lab_estudios"]');
          if (est) est.value = entry.data.lab_estudios || entry.data.lab || entry.data.estudios || '';
          const dx = pLab.querySelector('[name="lab_dx"]');
          if (dx) dx.value = entry.data.lab_dx || entry.data.dx || '';
          const ind = pLab.querySelector('[name="lab_indicaciones"]');
          if (ind) ind.value = entry.data.lab_indicaciones || entry.data.indicaciones || '';
        }
        if (typeof global.setFormReadonly === 'function') global.setFormReadonly(!!(entry.locked || entry.estado === 'firmado'));
        if (typeof global.setAppView === 'function') global.setAppView('documento');
        if (global.AcheHIS && typeof global.AcheHIS.refresh === 'function') global.AcheHIS.refresh();
        return;
      }
      if (entry && entry.data && entry.data._doc_tipo === 'solicitud_imagenologia') {
        if (typeof global.setDocMode === 'function') global.setDocMode('imagen', true);
        if (typeof global.setFormData === 'function') global.setFormData(entry.data);
        global.currentDocHistorialId = entry.id;
        global.selectedPatientKey = entry.patientKey || '';
        const pImg = document.getElementById('doc_imagen');
        if (pImg) {
          const est = pImg.querySelector('[name="img_estudios"]');
          if (est) est.value = entry.data.img_estudios || entry.data.imaging || entry.data.estudios || '';
          const reg = pImg.querySelector('[name="img_region"]');
          if (reg) reg.value = entry.data.img_region || entry.data.regionAnatomica || '';
          const dx = pImg.querySelector('[name="img_dx"]');
          if (dx) dx.value = entry.data.img_dx || entry.data.dx || '';
          const ind = pImg.querySelector('[name="img_indicaciones"]');
          if (ind) ind.value = entry.data.img_indicaciones || entry.data.indicaciones || '';
        }
        if (typeof global.setFormReadonly === 'function') global.setFormReadonly(!!(entry.locked || entry.estado === 'firmado'));
        if (typeof global.setAppView === 'function') global.setAppView('documento');
        if (global.AcheHIS && typeof global.AcheHIS.refresh === 'function') global.AcheHIS.refresh();
        return;
      }
      if (typeof global.abrirDocumentoPaciente === 'function') {
        global.abrirDocumentoPaciente(id, false);
      } else if (typeof global.cargarItemHistorial === 'function') {
        global.cargarItemHistorial(id);
      }
    } catch (e) {
      console.error(e);
      toast('No se pudo abrir el documento');
    }
  }

  function printDoc(id) {
    try {
      const hist = typeof global.getHistorial === 'function' ? global.getHistorial() : [];
      const entry = hist.find(function (h) { return String(h.id) === String(id); });
      if (!entry) {
        toast('Documento no encontrado para imprimir');
        return;
      }
      if (entry.data && entry.data._doc_tipo === 'solicitud_laboratorio' && typeof global.AchePrintSolicitudLab === 'function') {
        global.AchePrintSolicitudLab({ patient: entry, data: entry.data });
        return;
      }
      if (entry.data && entry.data._doc_tipo === 'solicitud_imagenologia' && typeof global.AchePrintSolicitudImagen === 'function') {
        global.AchePrintSolicitudImagen({ patient: entry, data: entry.data });
        return;
      }
      if (entry.data && entry.data._doc_tipo === 'consentimiento_informado' && typeof global.AchePrintConsentimiento === 'function') {
        global.AchePrintConsentimiento({ patient: entry, data: entry.data });
        return;
      }
      if (entry.data && entry.data._doc_tipo === 'interconsulta_medica' && typeof global.AchePrintInterconsulta === 'function') {
        global.AchePrintInterconsulta({ patient: entry, data: entry.data });
        return;
      }
      if (entry.data && entry.data._doc_tipo === 'receta_medica' && typeof global.AchePrintReceta === 'function') {
        global.AchePrintReceta({ patient: entry, data: entry.data });
        return;
      }
      if (entry.data && isHospitalFormatTipo(entry.data._doc_tipo) && typeof global.AchePrintHospitalFormat === 'function') {
        global.AchePrintHospitalFormat({ formatId: entry.data._doc_tipo, patient: entry, data: entry.data });
        return;
      }
      if (typeof global.imprimirDocumentoConEdicion === 'function') {
        global.imprimirDocumentoConEdicion(entry);
        return;
      }
      openDoc(id);
      setTimeout(function () {
        if (typeof global.vistaPreviaHC === 'function') {
          global.vistaPreviaHC({ createdAt: entry.id || Date.now(), title: entry.tipo || 'Documento Clínico' });
        } else {
          window.print();
        }
      }, 350);
    } catch (e) {
      console.error(e);
      toast('No se pudo iniciar la impresión');
    }
  }

  function closeHub() {
    _lastHubDismissedAt = Date.now();
    _activeHubKey = null;
    _activeHubLatestId = null;
    if (typeof global.setOverlayOpen === 'function') {
      global.setOverlayOpen('paciente_expedientes_modal', false);
    }
    const modal = document.getElementById('paciente_expedientes_modal');
    if (modal) {
      modal.classList.remove('show');
      modal.hidden = true;
      modal.setAttribute('hidden', '');
      modal.style.display = 'none';
    }
    document.body.classList.remove('modal-open');
  }

  async function startNewFromHub(patientKey, tipo) {
    closeHub();
    if (tipo === 'hc') {
      const group = resolveGroup(patientKey);
      if (group && group.items && group.items.length) {
        openDoc(group.items[0].id);
      } else {
        if (typeof global.setAppView === 'function') global.setAppView('documento');
      }
      return;
    }
    if (isConsentTipo(tipo)) {
      await startConsent(patientKey, tipo);
      return;
    }
    if (isHospitalFormatTipo(tipo)) {
      await startHospitalFormat(patientKey, tipo);
      return;
    }
    if (tipo === 'lab' || tipo === 'imagen') {
      const group = resolveGroup(patientKey);
      let latestDx = '';
      if (group && group.items && group.items.length) {
        const latest = group.items[0];
        latestDx = (latest.data && (latest.data.dx || latest.data.ne_dx)) || latest.dx || '';
        if (typeof global.abrirDocumentoPaciente === 'function') {
          global.abrirDocumentoPaciente(latest.id, false);
        }
      }
      global.currentDocHistorialId = null;
      global.selectedPatientKey = (group && group.key) || patientKey;
      if (typeof global.setDocMode === 'function') {
        global.setDocMode(tipo, true);
      }
      if (tipo === 'lab') {
        const pLab = document.getElementById('doc_lab');
        if (pLab) {
          const est = pLab.querySelector('[name="lab_estudios"]');
          if (est) est.value = '';
          const ind = pLab.querySelector('[name="lab_indicaciones"]');
          if (ind) ind.value = '';
          const pri = pLab.querySelector('[name="lab_prioridad"]');
          if (pri) pri.value = 'Ordinaria / Rutina';
          const dx = pLab.querySelector('[name="lab_dx"]');
          if (dx) {
            const curData = typeof global.getFormData === 'function' ? global.getFormData() : {};
            dx.value = latestDx || curData.dx || '';
          }
        }
      } else if (tipo === 'imagen') {
        const pImg = document.getElementById('doc_imagen');
        if (pImg) {
          const est = pImg.querySelector('[name="img_estudios"]');
          if (est) est.value = '';
          const reg = pImg.querySelector('[name="img_region"]');
          if (reg) reg.value = '';
          const ind = pImg.querySelector('[name="img_indicaciones"]');
          if (ind) ind.value = '';
          const pri = pImg.querySelector('[name="img_prioridad"]');
          if (pri) pri.value = 'Ordinaria / Rutina';
          const dx = pImg.querySelector('[name="img_dx"]');
          if (dx) {
            const curData = typeof global.getFormData === 'function' ? global.getFormData() : {};
            dx.value = latestDx || curData.dx || '';
          }
        }
      }
      if (typeof global.setFormReadonly === 'function') global.setFormReadonly(false);
      if (typeof global.setAppView === 'function') {
        global.setAppView('documento');
      }
      if (global.AcheHIS && typeof global.AcheHIS.refresh === 'function') global.AcheHIS.refresh();
      toast('Nueva solicitud de ' + (tipo === 'lab' ? 'laboratorio' : 'imagenología') + ' · Capture los datos requeridos');
      return;
    }
    if (typeof global.nuevaAtencionMismoPaciente === 'function') {
      await global.nuevaAtencionMismoPaciente(patientKey, tipo);
      return;
    }
    toast('No se pudo crear el documento');
  }

  function ensureConsentPanel() {
    let panel = document.getElementById('doc_consent');
    if (panel) return panel;
    const printArea = document.getElementById('print-area');
    if (!printArea) return null;
    panel = document.createElement('div');
    panel.id = 'doc_consent';
    panel.className = 'doc-panel';
    panel.setAttribute('hidden', '');
    const isFlagship = (function() {
      try {
        if (typeof global.getAcheClinicContext === 'function') return global.getAcheClinicContext().isFlagship;
      } catch (e) {}
      return false;
    })();
    let brandObj = { name: isFlagship ? 'MediSwift Clinical Platform' : '', tagline: '', logoUrl: isFlagship ? './logo-mediswift.png' : '', phone: '', address: '' };
    try {
      if (global.AcheInstituciones && typeof global.AcheInstituciones.getActive === 'function') {
        const inst = global.AcheInstituciones.getActive();
        if (inst) {
          let t = String(inst.tagline || '').trim();
          if (/^expediente\s+cl[ií]nico\s+oficial$/i.test(t)) t = '';
          const cleanId = String(inst.id || '').trim().toLowerCase();
          const instFlagship = !cleanId || cleanId === 'mediswift-flagship' || cleanId === 'mediswift-general' || cleanId === 'mediswift';
          brandObj = { name: inst.name || (instFlagship ? 'MediSwift Clinical Platform' : ''), tagline: t, logoUrl: inst.logoUrl || (instFlagship ? './logo-mediswift.png' : ''), phone: inst.phone || '', address: inst.address || '' };
        }
      }
    } catch (e) {}
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const cleanAddr = String(brandObj.address || '').replace(/^(?:direcci[oó]n|domicilio)\s*:\s*/i, '').trim();
    const phonePart = brandObj.phone ? (/^tel\.?\b/i.test(brandObj.phone) ? brandObj.phone : ('Tel. ' + brandObj.phone)) : '';
    const contactLine = [phonePart, cleanAddr].filter(Boolean).join(' · ');
    const subLine = brandObj.name + (brandObj.tagline ? (' — ' + brandObj.tagline) : '');

    panel.innerHTML =
      '<div class="header">' +
      '<div class="logo-box"><img src="' + esc(brandObj.logoUrl) + '" alt="Logo ' + esc(brandObj.name) + '"></div>' +
      '<div class="header-center"><h2>CONSENTIMIENTO INFORMADO</h2><p class="header-sub">' + esc(subLine) + '</p></div>' +
      '<div class="header-spacer"></div>' +
      '</div>' +
      '<div class="sec">IDENTIFICACIÓN DEL PACIENTE</div>' +
      '<div class="grid g2" style="margin-bottom:0;">' +
      '<div class="field"><label>Tipo de consentimiento</label>' +
      '<div style="display:flex;align-items:stretch;gap:8px;flex-wrap:wrap;">' +
      '<select name="ci_tipo" style="flex:1;min-width:190px;" onchange="if(window.AcheExpediente&&AcheExpediente.applyConsentTemplate)AcheExpediente.applyConsentTemplate(this.value)">' +
      '<option value="consent_proc">Procedimiento Terapéutico / Diagnóstico</option>' +
      '<option value="consent_qx">Intervención Quirúrgica</option>' +
      '<option value="consent_anest">Procedimiento Anestésico y Sedación</option>' +
      '<option value="consent_datos">Uso de Datos Clínicos</option>' +
      '<option value="consent_transfusion">Transfusión Sanguínea y Hemoderivados</option>' +
      '<option value="consent_alta_voluntaria">Alta Voluntaria / Deslinde Médico</option>' +
      '</select>' +
      '<div class="doc-confirm-recuadro no-print" data-confirm-scope="consent" style="display:flex;align-items:center;gap:6px;padding:4px 8px;border:1.5px solid #93c5fd;border-radius:8px;background:#eff6ff;">' +
      '<label style="display:flex;align-items:center;gap:4px;font-size:11px;font-weight:700;color:#1e3a8a;margin:0;cursor:pointer;"><input type="checkbox" class="as-confirm-chk" data-confirm-chk="consent" aria-label="Confirmar creación del consentimiento"> Confirmar</label>' +
      '<button type="button" class="btn-ui primary" style="padding:4px 10px;font-size:11px;font-weight:700;" onclick="if(window.AcheExpediente&&AcheExpediente.saveAndPrintConsent)AcheExpediente.saveAndPrintConsent();">Confirmar creación</button>' +
      '</div></div></div>' +
      '<div class="field"><label>Fecha</label><input name="ci_fecha" type="datetime-local"></div>' +
      '</div>' +
      '<input name="ci_titulo" type="hidden" value="">' +
      '<div class="field full"><label>Nombre del paciente</label><input name="nombre" type="text"></div>' +
      '<div class="grid g3">' +
      '<div class="field"><label>Apellido paterno</label><input name="apellido_paterno" type="text"></div>' +
      '<div class="field"><label>Apellido materno</label><input name="apellido_materno" type="text"></div>' +
      '<div class="field"><label>Nombre(s)</label><input name="nombres" type="text"></div>' +
      '</div>' +
      '<div class="grid g2">' +
      '<div class="field"><label>Edad</label><input name="edad" type="text"></div>' +
      '<div class="field"><label>Sexo</label><input name="genero" type="text"></div>' +
      '</div>' +
      '<div class="field full"><label>1. Acto o procedimiento médico-quirúrgico autorizado</label>' +
      '<textarea name="ci_procedimiento" rows="2" class="auto-grow" placeholder=""></textarea></div>' +
      '<div class="field full"><label>2. Objetivos y alcances del procedimiento</label>' +
      '<textarea name="ci_objetivos" rows="2" class="auto-grow" placeholder=""></textarea></div>' +
      '<div class="field full"><label>3. Riesgos inherentes y posibles complicaciones</label>' +
      '<textarea name="ci_riesgos" rows="2" class="auto-grow"></textarea></div>' +
      '<div class="grid g2">' +
      '<div class="field"><label>4a. Beneficios esperados</label><textarea name="ci_beneficios" rows="2" class="auto-grow"></textarea></div>' +
      '<div class="field"><label>4b. Alternativas de manejo</label><textarea name="ci_alternativas" rows="2" class="auto-grow"></textarea></div>' +
      '</div>' +
      '<div class="field full"><label>5. Plan de atención ante contingencias o urgencias</label>' +
      '<textarea name="ci_contingencias" rows="2" class="auto-grow"></textarea></div>' +
      '<div class="field full"><label>Declaración del paciente</label>' +
      '<textarea name="ci_declaracion" rows="3" class="auto-grow">' +
      'Declaro que he recibido explicación clara y comprensible sobre el procedimiento, sus riesgos, beneficios y alternativas; he podido formular preguntas y otorgo mi consentimiento de manera libre e informada.' +
      '</textarea></div>' +
      '<div class="sec">FIRMAS OBLIGATORIAS (NOM-004 §10.1.1 — 4 FIRMANTES)</div>' +
      '<div class="firma-box consent-firma-box">' +
      '<div>' +
      '<h4>PACIENTE O REPRESENTANTE</h4>' +
      '<label style="font-size:10px;font-weight:700;">Nombre</label>' +
      '<input name="ci_firma_paciente_nombre" type="text" placeholder="">' +
      '<label style="font-size:10px;font-weight:700;">Firma</label>' +
      '<input name="ci_firma_paciente" type="text" placeholder="">' +
      '<label style="font-size:10px;font-weight:700;">Parentesco (si aplica)</label>' +
      '<input name="ci_parentesco" type="text" placeholder="">' +
      '</div>' +
      '<div>' +
      '<h4>MÉDICO QUE INFORMA</h4>' +
      '<label style="font-size:10px;font-weight:700;">Nombre</label>' +
      '<input name="med_nombre" type="text">' +
      '<label style="font-size:10px;font-weight:700;">Cédula</label>' +
      '<input name="med_cedula" type="text">' +
      '<label style="font-size:10px;font-weight:700;">Firma</label>' +
      '<input name="med_firma" type="text" placeholder="">' +
      '</div>' +
      '</div>' +
      '<div class="firma-box consent-firma-box" style="margin-top:10px;">' +
      '<div>' +
      '<h4>TESTIGO 1 (OBLIGATORIO NOM-004)</h4>' +
      '<label style="font-size:10px;font-weight:700;">Nombre completo</label>' +
      '<input name="ci_testigo1_nombre" type="text" placeholder="">' +
      '<label style="font-size:10px;font-weight:700;">Parentesco / Identificación</label>' +
      '<input name="ci_testigo1_parentesco" type="text" placeholder="">' +
      '</div>' +
      '<div>' +
      '<h4>TESTIGO 2 (OBLIGATORIO NOM-004)</h4>' +
      '<label style="font-size:10px;font-weight:700;">Nombre completo</label>' +
      '<input name="ci_testigo2_nombre" type="text" placeholder="">' +
      '<label style="font-size:10px;font-weight:700;">Parentesco / Identificación</label>' +
      '<input name="ci_testigo2_parentesco" type="text" placeholder="">' +
      '</div>' +
      '</div>' +
      '<div class="actions no-print" style="margin-top:18px;padding:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
      '<button type="button" class="btn-ui muted" onclick="setDocMode(\'hc\');" style="min-height:44px;font-weight:700;">Volver a Historia Clínica</button>' +
      '<button type="button" class="btn-ui primary" onclick="if(window.AcheExpediente&&AcheExpediente.saveAndPrintConsent)AcheExpediente.saveAndPrintConsent();" style="min-height:44px;font-weight:800;padding:8px 20px;font-size:13px;">Confirmar creación e Imprimir Consentimiento Oficial</button>' +
      '</div>' +
      '<div class="doc-footer-static" style="margin-top:18px;padding-top:8px;border-top:1.5px solid #1F4E79;text-align:center;">' +
      '<div style="font-size:10.5px;font-weight:800;color:#0f172a;text-transform:uppercase;letter-spacing:0.3px;">' + esc(brandObj.name.toUpperCase()) + '</div>' +
      (brandObj.tagline ? '<div style="font-size:9.5px;font-weight:700;color:#0f172a;margin-top:1px;">' + esc(brandObj.tagline) + '</div>' : '') +
      (contactLine ? '<div style="font-size:8.5px;color:#475569;margin-top:3px;">' + esc(contactLine) + '</div>' : '') +
      '</div>';
    printArea.appendChild(panel);
    return panel;
  }

  function showOnlyConsentPanel() {
    const ids = ['doc_hc', 'doc_evol', 'doc_interconsulta', 'doc_hc_ped', 'doc_hc_rn', 'doc_receta', 'doc_lab', 'doc_imagen', 'doc_consent', 'doc_formato_hosp'];
    ids.forEach(function (id) {
      const el = document.getElementById(id);
      if (!el) return;
      if (id === 'doc_consent') el.removeAttribute('hidden');
      else el.setAttribute('hidden', '');
    });
    try {
      if (typeof global.docMode !== 'undefined') global.docMode = 'consent';
      if (typeof global.updateContextualUiForDocMode === 'function') global.updateContextualUiForDocMode('consent');
    } catch (e) {}
  }

  function applyConsentTemplate(kind) {
    const tpl = CONSENT_TEMPLATES_ACHE[kind] || CONSENT_TEMPLATES_ACHE.consent_proc;
    const panel = document.getElementById('doc_consent');
    if (!panel || !tpl) return;
    const setVal = (name, val) => {
      const el = panel.querySelector('[name="' + name + '"]');
      if (el) el.value = val || '';
    };
    setVal('ci_titulo', tpl.title);
    setVal('ci_procedimiento', tpl.acto);
    setVal('ci_objetivos', tpl.objetivos);
    setVal('ci_riesgos', tpl.riesgos);
    setVal('ci_beneficios', tpl.beneficios);
    setVal('ci_alternativas', tpl.alternativas);
    setVal('ci_contingencias', tpl.contingencias);
    setVal('ci_declaracion', tpl.declaracion);
  }

  async function saveAndPrintConsent() {
    const data = typeof global.getFormData === 'function' ? global.getFormData() : {};
    const panel = document.getElementById('doc_consent');
    if (panel) {
      panel.querySelectorAll('input, textarea, select').forEach(function (el) {
        if (el.name) data[el.name] = el.value;
      });
    }
    let printed = false;
    function openConsentPopup() {
      if (printed) return;
      printed = true;
      if (typeof global.AchePrintConsentimiento === 'function') {
        global.AchePrintConsentimiento({
          patient: {
            id: global.selectedPatientKey || data.folio || '',
            nombre: data.nombre || [data.apellido_paterno, data.apellido_materno, data.nombres].filter(Boolean).join(' '),
            edad: data.edad,
            genero: data.genero,
            expediente: data.expediente
          },
          data: data
        });
      } else {
        window.print();
      }
    }
    try {
      const pChk = document.querySelector('#doc_consent [data-confirm-chk="consent"]');
      if (pChk) pChk.checked = true;
      if (typeof global.guardarYSincronizarNube === 'function') {
        await global.guardarYSincronizarNube({
          silent: true,
          explicitConfirm: true,
          onBeforeCloudSync: function () {
            if (typeof global.updateDocConfirmationUI === 'function') global.updateDocConfirmationUI();
            openConsentPopup();
          }
        });
      } else if (typeof global.saveToHistorial === 'function') {
        global.saveToHistorial({ explicitConfirm: true });
      }
      if (typeof global.updateDocConfirmationUI === 'function') global.updateDocConfirmationUI();
    } catch (e) {}
    openConsentPopup();
  }

  function ensureHospitalFormatPanel(formatId, existingData) {
    const tpl = HOSPITAL_TEMPLATES_ACHE[formatId] || HOSPITAL_TEMPLATES_ACHE.sol_indicaciones;
    const printArea = document.getElementById('print-area');
    if (!printArea || !tpl) return null;
    let panel = document.getElementById('doc_formato_hosp');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'doc_formato_hosp';
      panel.className = 'doc-panel';
      panel.setAttribute('hidden', '');
      printArea.appendChild(panel);
    }
    panel.dataset.formatId = formatId;
    const rawCur = existingData || (typeof global.getFormData === 'function' ? global.getFormData() : {});
    const cur = Object.assign({}, rawCur);
    if (!cur.nombre) {
      cur.nombre = [cur.apellido_paterno, cur.apellido_materno, cur.nombres].filter(Boolean).join(' ').trim();
    }
    const med = typeof global.getMedicoSesion === 'function' ? global.getMedicoSesion() : {};
    const fieldsHtml = tpl.fields.map(function (f) {
      const val = (cur[f.name] != null && String(cur[f.name]).trim() !== '') ? cur[f.name] : f.def;
      if (f.type === 'textarea') {
        return '<div class="field full"><label>' + esc(f.label) + '</label><textarea name="' + esc(f.name) + '" rows="3" class="auto-grow">' + esc(val) + '</textarea></div>';
      }
      return '<div class="field full"><label>' + esc(f.label) + '</label><input name="' + esc(f.name) + '" type="text" value="' + esc(val) + '"></div>';
    }).join('');

    panel.innerHTML =
      '<div class="header"><div class="header-center"><h2>' + esc(tpl.title) + '</h2><p class="header-sub">Formato Hospitalario Oficial NOM-004</p></div></div>' +
      '<div class="sec">IDENTIFICACIÓN DEL PACIENTE</div>' +
      '<div class="grid g3">' +
      '<div class="field"><label>Nombre completo</label><input name="nombre" type="text" value="' + esc(cur.nombre || '') + '"></div>' +
      '<div class="field"><label>Edad</label><input name="edad" type="text" value="' + esc(cur.edad || '') + '"></div>' +
      '<div class="field"><label>Sexo</label><input name="genero" type="text" value="' + esc(cur.genero || '') + '"></div>' +
      '</div>' +
      '<input type="hidden" name="_doc_tipo" value="' + esc(formatId) + '">' +
      '<div class="sec">CONTENIDO CLÍNICO DEL FORMATO</div>' +
      '<div class="grid">' + fieldsHtml + '</div>' +
      '<div class="sec">MÉDICO RESPONSABLE</div>' +
      '<div class="grid g2">' +
      '<div class="field"><label>Nombre del médico</label><input name="med_nombre" type="text" value="' + esc(cur.med_nombre || med.med_nombre || '') + '"></div>' +
      '<div class="field"><label>Cédula profesional</label><input name="med_cedula" type="text" value="' + esc(cur.med_cedula || med.med_cedula || '') + '"></div>' +
      '</div>' +
      '<div class="actions no-print" style="margin-top:18px;padding:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
      '<button type="button" class="btn-ui muted" onclick="setDocMode(\'hc\');" style="min-height:44px;font-weight:700;">Volver a Historia Clínica</button>' +
      '<button type="button" class="btn-ui primary" onclick="if(window.AcheExpediente&&AcheExpediente.saveAndPrintHospitalFormat)AcheExpediente.saveAndPrintHospitalFormat();" style="min-height:44px;font-weight:800;padding:8px 20px;font-size:13px;">Confirmar creación y Emitir Formato Oficial</button>' +
      '</div>';
    return panel;
  }

  function showOnlyHospitalFormatPanel(formatId) {
    const resolvedId = HOSPITAL_TEMPLATES_ACHE[formatId] ? formatId : 'sol_indicaciones';
    const ids = ['doc_hc', 'doc_evol', 'doc_interconsulta', 'doc_hc_ped', 'doc_hc_rn', 'doc_receta', 'doc_lab', 'doc_imagen', 'doc_consent', 'doc_formato_hosp'];
    ids.forEach(function (id) {
      const el = document.getElementById(id);
      if (!el) return;
      if (id === 'doc_formato_hosp') el.removeAttribute('hidden');
      else el.setAttribute('hidden', '');
    });
    try {
      if (typeof global.docMode !== 'undefined') global.docMode = resolvedId;
      ['doc-evol', 'doc-interconsulta', 'doc-hc-ped', 'doc-hc-rn', 'doc-consent', 'doc-receta', 'doc-lab', 'doc-imagen'].forEach(function (cls) {
        document.body.classList.remove(cls);
      });
      const tpl = HOSPITAL_TEMPLATES_ACHE[resolvedId];
      const titleEl = document.getElementById('print_running_title');
      if (titleEl && tpl) titleEl.textContent = tpl.title;
      if (typeof global.currentAppView !== 'undefined' && global.currentAppView === 'documento') {
        const targetSub = (resolvedId === 'sol_indicaciones' || resolvedId === 'sol_enfermeria') ? 'ordenes' : 'notas';
        global.currentPatientSubTab = targetSub;
        ['resumen', 'notas', 'ordenes', 'resultados', 'seguros'].forEach(function (t) {
          const b = document.getElementById('as_tab_' + t);
          if (b) {
            const active = (t === targetSub);
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-selected', active ? 'true' : 'false');
          }
        });
        const resView = document.getElementById('as_resumen_tab_view');
        const wrap = document.querySelector('.wrap');
        if (resView) resView.setAttribute('hidden', '');
        if (wrap) wrap.style.display = '';
      }
      if (typeof global.syncLeftRailTipoDocSelect === 'function') global.syncLeftRailTipoDocSelect();
      if (typeof global.updateContextualUiForDocMode === 'function') global.updateContextualUiForDocMode(resolvedId);
      if (typeof global.updateDocConfirmationUI === 'function') global.updateDocConfirmationUI();
    } catch (e) {}
  }

  function showHospitalFormatInWorkspace(formatId, silent) {
    const resolvedId = HOSPITAL_TEMPLATES_ACHE[formatId] ? formatId : 'sol_indicaciones';
    if (typeof global.syncNombreCompleto === 'function') global.syncNombreCompleto();
    const cur = typeof global.getFormData === 'function' ? Object.assign({}, global.getFormData()) : {};
    if (!cur.nombre) {
      cur.nombre = [cur.apellido_paterno, cur.apellido_materno, cur.nombres].filter(Boolean).join(' ').trim();
    }
    cur._doc_tipo = resolvedId;
    const panel = ensureHospitalFormatPanel(resolvedId, cur);
    if (!panel) return;
    ensureHiddenPatientMetaInputs(panel, cur);
    showOnlyHospitalFormatPanel(resolvedId);
    applyActiveInstitutionBranding(false);
    panel.querySelectorAll('textarea').forEach(function (ta) {
      if (typeof global.autoGrowTextarea === 'function') global.autoGrowTextarea(ta);
    });
    if (!silent) toast(labelForTipo(resolvedId));
  }

  const PRESERVED_DOC_FIELDS = {
    med_nombre: 1,
    med_cedula: 1,
    med_universidad: 1,
    med_caracter: 1,
    med_firma: 1,
    med_sello: 1,
    med_estab: 1,
    med_dom: 1,
    med_clues: 1,
    med_fecha: 1,
    med_firmante_id: 1,
    med_rfc: 1,
    med_email: 1,
    med_telefono: 1,
    med_celular: 1
  };

  function clearClinicalPatientFieldsInPrintArea() {
    const printArea = document.getElementById('print-area');
    if (printArea) {
      printArea.querySelectorAll('input, textarea, select').forEach(function (el) {
        const name = el.name || '';
        if (name && PRESERVED_DOC_FIELDS[name]) return;
        const type = String(el.type || '').toLowerCase();
        if (type === 'button' || type === 'submit' || type === 'reset') return;
        if (type === 'checkbox' || type === 'radio') {
          if (el.checked) el.checked = false;
        } else if (el.value !== '') {
          el.value = '';
        }
      });
    }
    try {
      if (global.AcheIpas && typeof global.AcheIpas.reset === 'function') global.AcheIpas.reset();
    } catch (e) {}
    try {
      if (typeof global.resetResumenPanelForPatient === 'function') global.resetResumenPanelForPatient();
    } catch (e) {}
  }

  function applyActiveInstitutionBranding(force) {
    try {
      if (global.AcheInstituciones && typeof global.AcheInstituciones.getActive === 'function' && typeof global.AcheInstituciones.applyToDOM === 'function') {
        const inst = global.AcheInstituciones.getActive();
        if (inst) global.AcheInstituciones.applyToDOM(inst, false, force ? { force: true } : undefined);
      }
    } catch (e) {}
  }

  function ensureHiddenPatientMetaInputs(panel, values) {
    if (!panel || !values) return;
    ['expediente', 'fnac', 'curp', 'tel', 'folio'].forEach(function (fieldName) {
      let inp = panel.querySelector('[name="' + fieldName + '"]');
      if (!inp) {
        inp = document.createElement('input');
        inp.type = 'hidden';
        inp.name = fieldName;
        panel.appendChild(inp);
      }
      inp.value = values[fieldName] != null ? String(values[fieldName]) : '';
    });
  }

  async function startHospitalFormat(patientKey, formatId) {
    const group = resolveGroup(patientKey);
    if (!group) {
      toast('Paciente no encontrado');
      return;
    }
    const latest = group.items[0] || {};
    const keep = Object.assign({
      nombre: latest.nombre || group.nombre || '',
      edad: latest.edad || '',
      genero: latest.genero || '',
      expediente: latest.aseguradora || '',
      dx: latest.dx || ''
    }, latest.data || {});
    keep._doc_tipo = formatId;

    clearClinicalPatientFieldsInPrintArea();
    const panel = ensureHospitalFormatPanel(formatId, keep);
    ensureHiddenPatientMetaInputs(panel, keep);
    showOnlyHospitalFormatPanel(formatId);
    applyActiveInstitutionBranding(false);

    global.currentDocHistorialId = null;
    global.selectedPatientKey = group.key || patientKey;
    if (typeof global.setFormReadonly === 'function') global.setFormReadonly(false);
    if (typeof global.setAppView === 'function') global.setAppView('documento');
    toast('Formato hospitalario listo');
  }

  function openHospitalFormatEditor(entry) {
    const d = entry.data || {};
    const fmtId = d._doc_tipo || 'sol_indicaciones';
    clearClinicalPatientFieldsInPrintArea();
    const panel = ensureHospitalFormatPanel(fmtId, d);
    ensureHiddenPatientMetaInputs(panel, Object.assign({ expediente: entry.aseguradora || '' }, d));
    showOnlyHospitalFormatPanel(fmtId);
    applyActiveInstitutionBranding(false);
    global.currentDocHistorialId = entry.id;
    global.selectedPatientKey = entry.patientKey || '';
    if (typeof global.setFormReadonly === 'function') {
      global.setFormReadonly(!!(entry.locked || entry.estado === 'firmado'));
    }
    if (typeof global.setAppView === 'function') global.setAppView('documento');
  }

  async function saveAndPrintHospitalFormat() {
    const panel = document.getElementById('doc_formato_hosp');
    if (!panel) return;
    const formatId = panel.dataset.formatId || 'sol_indicaciones';
    const curData = typeof global.getFormData === 'function' ? global.getFormData() : {};
    panel.querySelectorAll('input, textarea, select').forEach(function (el) {
      if (el.name) curData[el.name] = el.value;
    });
    curData._doc_tipo = formatId;
    const tpl = HOSPITAL_TEMPLATES_ACHE[formatId];
    const patientNom = curData.nombre || [curData.apellido_paterno, curData.apellido_materno, curData.nombres].filter(Boolean).join(' ') || 'Paciente';
    const pKey = global.selectedPatientKey || (typeof global.patientKeyFromNombre === 'function' ? global.patientKeyFromNombre(patientNom) : patientNom.toLowerCase());
    const recId = Date.now();
    const record = {
      id: recId,
      tipo: tpl ? tpl.title : formatId,
      nombre: patientNom,
      edad: curData.edad || '',
      genero: curData.genero || '',
      aseguradora: curData.expediente || curData.aseguradora || '',
      patientKey: pKey,
      dx: curData.diagnostico || curData.diagnosticoIngreso || curData.diagnosticoFinal || curData.dx || '',
      fecha: new Date().toISOString(),
      estado: 'confirmado',
      creacionConfirmada: true,
      confirmadoAt: new Date().toISOString(),
      data: Object.assign({}, curData, { creacionConfirmada: true })
    };
    try {
      let hist = typeof global.getHistorial === 'function' ? global.getHistorial().slice() : [];
      hist.unshift(record);
      if (hist.length > 400) hist = hist.slice(0, 400);
      if (typeof global.setHistorialActivo === 'function') global.setHistorialActivo(hist);
      if (typeof global.syncPatientToCloud === 'function') global.syncPatientToCloud(record, { silent: true }).catch(function () {});
      if (typeof global.refreshPatientPanel === 'function') global.refreshPatientPanel();
      if (global.AcheHIS && typeof global.AcheHIS.refresh === 'function') global.AcheHIS.refresh();
    } catch (e) { console.error(e); }
    toast('Formato hospitalario guardado');
    if (typeof global.AchePrintHospitalFormat === 'function') {
      global.AchePrintHospitalFormat({
        formatId: formatId,
        patient: { id: pKey, nombre: patientNom, edad: curData.edad, genero: curData.genero, expediente: curData.expediente },
        data: curData
      });
    } else {
      window.print();
    }
  }

  async function startConsent(patientKey, consentKind) {
    const group = resolveGroup(patientKey);
    if (!group) {
      toast('Paciente no encontrado');
      return;
    }
    const latest = group.items[0] || {};
    const keep = Object.assign({
      nombre: latest.nombre || group.nombre || '',
      edad: latest.edad || '',
      genero: latest.genero || '',
      expediente: latest.aseguradora || ''
    }, latest.data || {});

    clearClinicalPatientFieldsInPrintArea();
    ensureConsentPanel();
    showOnlyConsentPanel();
    applyConsentTemplate(consentKind || 'consent_proc');
    applyActiveInstitutionBranding(false);

    const med = typeof global.getMedicoSesion === 'function' ? global.getMedicoSesion() : {};
    const tpl = CONSENT_TEMPLATES_ACHE[consentKind || 'consent_proc'] || CONSENT_TEMPLATES_ACHE.consent_proc;
    const restore = {
      _doc_tipo: 'consentimiento_informado',
      _consent_kind: consentKind || 'consent_proc',
      apellido_paterno: keep.apellido_paterno || '',
      apellido_materno: keep.apellido_materno || '',
      nombres: keep.nombres || '',
      nombre: keep.nombre || group.nombre || '',
      edad: keep.edad || '',
      genero: keep.genero || '',
      fnac: keep.fnac || '',
      curp: keep.curp || '',
      tel: keep.tel || '',
      expediente: keep.expediente || '',
      folio: keep.folio || '',
      ci_tipo: consentKind || 'consent_proc',
      ci_titulo: tpl.title,
      ci_procedimiento: tpl.acto,
      ci_objetivos: tpl.objetivos,
      ci_riesgos: tpl.riesgos,
      ci_beneficios: tpl.beneficios,
      ci_alternativas: tpl.alternativas,
      ci_contingencias: tpl.contingencias,
      ci_declaracion: tpl.declaracion,
      ci_firma_paciente_nombre: keep.nombre || group.nombre || '',
      ci_testigo1_nombre: '',
      ci_testigo1_parentesco: '',
      ci_testigo2_nombre: '',
      ci_testigo2_parentesco: '',
      med_nombre: med.med_nombre || keep.med_nombre || '',
      med_cedula: med.med_cedula || keep.med_cedula || '',
      med_firma: ''
    };

    try {
      const now = new Date();
      now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
      restore.ci_fecha = now.toISOString().slice(0, 16);
    } catch (e) {}

    const panel = document.getElementById('doc_consent');
    if (panel) {
      ensureHiddenPatientMetaInputs(panel, restore);
      Object.keys(restore).forEach(function (k) {
        const el = panel.querySelector('[name="' + k + '"]');
        if (el && restore[k] != null) el.value = restore[k];
      });
    }

    global.currentDocHistorialId = null;
    global.selectedPatientKey = group.key || patientKey;
    if (typeof global.setFormReadonly === 'function') global.setFormReadonly(false);
    if (typeof global.setAppView === 'function') global.setAppView('documento');
    if (typeof global.resetUndoHistory === 'function') global.resetUndoHistory();
    if (typeof global.refreshPatientPanel === 'function') global.refreshPatientPanel();
    toast('Nuevo consentimiento informado');
  }

  function openConsentEditor(entry) {
    ensureConsentPanel();
    showOnlyConsentPanel();
    const d = entry.data || {};
    if (typeof global.setFormData === 'function') global.setFormData(d);
    const panel = document.getElementById('doc_consent');
    if (panel) {
      Object.keys(d).forEach(function (k) {
        const el = panel.querySelector('[name="' + k + '"]');
        if (el && d[k] != null) el.value = d[k];
      });
    }
    global.currentDocHistorialId = entry.id;
    global.selectedPatientKey = entry.patientKey || '';
    if (typeof global.setFormReadonly === 'function') {
      global.setFormReadonly(!!(entry.locked || entry.estado === 'firmado'));
    }
    if (typeof global.setAppView === 'function') global.setAppView('documento');
    toast('Consentimiento informado · ' + (entry.nombre || ''));
  }

  function patchGetFormDataIfConsent(data) {
    const panel = document.getElementById('doc_consent');
    if (panel && !panel.hasAttribute('hidden')) {
      data = data || {};
      data._doc_tipo = 'consentimiento_informado';
      data._consent_kind = data.ci_tipo || data._consent_kind || 'consent_proc';
      return data;
    }
    const hospPanel = document.getElementById('doc_formato_hosp');
    if (hospPanel && !hospPanel.hasAttribute('hidden')) {
      data = data || {};
      data._doc_tipo = hospPanel.dataset.formatId || 'sol_indicaciones';
      return data;
    }
    return data;
  }

  function tipoLabelForSave(data) {
    if (data && data._doc_tipo === 'consentimiento_informado') {
      return labelForTipo(data._consent_kind || 'consent_proc');
    }
    if (data && isHospitalFormatTipo(data._doc_tipo)) {
      return labelForTipo(data._doc_tipo);
    }
    return null;
  }

  function injectStyles() {
    if (document.getElementById('exp_hub_styles')) return;
    const st = document.createElement('style');
    st.id = 'exp_hub_styles';
    st.textContent =
      '#paciente_expedientes_modal .cloud-modal{width:min(1100px,96vw);max-height:92vh;border-radius:14px;background:#f8fafc;}' +
      '.exp-id-card{background:linear-gradient(135deg,#eff6ff,#f0fdfa);border:1px solid #bfdbfe;border-radius:12px;padding:14px 16px;margin-bottom:12px;}' +
      '.exp-id-topbar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;}' +
      '.exp-id-name{font-size:20px;font-weight:900;color:#0f172a;letter-spacing:-.3px;}' +
      '.exp-id-badges{display:flex;gap:6px;align-items:center;}' +
      '.exp-modalidad-badge{font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;background:#dbeafe;color:#1e40af;border:1px solid #93c5fd;}' +
      '.exp-cama-badge{font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;background:#fef3c7;color:#92400e;border:1px solid #fde68a;}' +
      '.exp-id-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:6px 10px;}' +
      '.exp-id-cell{font-size:12px;}' +
      '.exp-id-cell.alert{background:#fee2e2;border:1px solid #fca5a5;border-radius:6px;padding:3px 6px;}' +
      '.exp-id-lab{display:block;font-size:9.5px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.3px;}' +
      '.exp-id-val{display:block;font-size:12.5px;font-weight:700;color:#0f172a;margin-top:1px;}' +
      '.alert-text{color:#b91c1c !important;font-weight:800 !important;}' +
      '.exp-vitals-strip{margin-top:8px;padding-top:6px;border-top:1px dashed #cbd5e1;display:flex;flex-wrap:wrap;gap:12px;font-size:11.5px;color:#334155;}' +
      '.exp-vitals-title{font-weight:800;color:#0B2F64;}' +
      '.exp-actions-container{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;margin-bottom:12px;box-shadow:0 1px 3px rgba(0,0,0,.04);}' +
      '.exp-actions-label{font-size:11px;font-weight:800;color:#0B2F64;text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;}' +
      '.exp-quick-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;}' +
      '.exp-quick-btn{border:1px solid transparent;border-radius:10px;padding:8px 10px;min-height:44px;text-align:left;cursor:pointer;transition:all .15s ease;display:flex;flex-direction:column;justify-content:center;gap:2px;}' +
      '.exp-quick-btn:hover{transform:translateY(-1px);box-shadow:0 3px 8px rgba(0,0,0,.08);}' +
      '.qb-title{font-size:12px;font-weight:800;display:block;}' +
      '.qb-sub{font-size:10px;font-weight:600;opacity:.8;display:block;}' +
      '.qb-lab{background:#059669;color:#fff;}' +
      '.qb-img{background:#0284c7;color:#fff;}' +
      '.qb-rx{background:#7c3aed;color:#fff;}' +
      '.qb-evol{background:#2563eb;color:#fff;}' +
      '.qb-ic{background:#475569;color:#fff;}' +
      '.qb-proc{background:#0d9488;color:#fff;}' +
      '.qb-full-hc{background:#0B2F64;color:#fff;}' +
      '.exp-table-header-bar{display:flex;justify-content:space-between;align-items:center;margin:12px 0 6px;}' +
      '.exp-list-title{margin:0;font-size:13.5px;color:#0B2F64;font-weight:800;}' +
      '.exp-count-badge{font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:#e2e8f0;color:#475569;}' +
      '.exp-table-wrap{background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow-x:auto;-webkit-overflow-scrolling:touch;box-shadow:0 1px 3px rgba(0,0,0,.04);}' +
      '.exp-table{width:100%;min-width:640px;border-collapse:collapse;font-size:12px;text-align:left;}' +
      '.exp-table thead th{background:#f1f5f9;color:#334155;font-weight:800;font-size:11px;padding:9px 12px;border-bottom:1px solid #cbd5e1;text-transform:uppercase;letter-spacing:.3px;}' +
      '.exp-table tbody tr{border-bottom:1px solid #f1f5f9;cursor:pointer;transition:background .1s ease;}' +
      '.exp-table tbody tr:hover{background:#f8fafc;}' +
      '.exp-table td{padding:9px 12px;vertical-align:top;}' +
      '.exp-time-main{display:block;font-weight:700;color:#0f172a;font-size:11.5px;white-space:nowrap;}' +
      '.exp-doc-badge-wrap{display:flex;gap:4px;align-items:center;margin-bottom:3px;}' +
      '.exp-doc-name{font-weight:800;color:#1e3a8a;font-size:12px;display:block;}' +
      '.exp-doc-kind{font-size:9.5px;font-weight:800;padding:1px 6px;border-radius:4px;text-transform:uppercase;}' +
      '.exp-doc-kind.kind-nota{background:#dbeafe;color:#1e40af;}' +
      '.exp-doc-kind.kind-solicitud{background:#ccfbf1;color:#0f766e;}' +
      '.exp-consent-tag{font-size:9.5px;font-weight:700;background:#fef3c7;color:#92400e;padding:1px 5px;border-radius:3px;}' +
      '.exp-summary-text{font-size:11.5px;color:#334155;line-height:1.45;max-height:54px;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;word-break:break-word;overflow-wrap:break-word;}' +
      '.exp-td-actions{text-align:right;white-space:nowrap;}' +
      '.btn-table-act{font-size:11px;padding:6px 10px;min-height:44px;margin-left:4px;font-weight:700;border-radius:6px;}' +
      '.btn-ui.soft-red{background:#fee2e2;color:#b91c1c;border:1px solid #fecaca;}' +
      '.btn-ui.soft-red:hover{background:#fecaca;color:#991b1b;}' +
      '.exp-empty{padding:24px;text-align:center;color:#64748b;background:#fff;border:1px dashed #cbd5e1;border-radius:12px;}' +
      '.exp-status{font-size:10px;font-weight:800;padding:1px 6px;border-radius:999px;border:1px solid transparent;}' +
      '.exp-status.st-borrador{background:#fef3c7;color:#92400e;border-color:#fde68a;}' +
      '.exp-status.st-confirmado{background:#d1fae5;color:#065f46;border-color:#6ee7b7;}' +
      '.exp-status.st-revision{background:#e0e7ff;color:#3730a3;border-color:#a5b4fc;}' +
      '.exp-status.st-firmado{background:#dbeafe;color:#1e40af;border-color:#93c5fd;}' +
      '.exp-status.st-pub,.exp-status.st-imp{background:#ecfdf5;color:#047857;border-color:#a7f3d0;}';
    document.head.appendChild(st);
  }

  function savePatientLocal(payload) {
    try {
      if (!payload || typeof payload !== 'object') return false;
      if (typeof global.applyIncomingMediSwiftSyncPayload === 'function') {
        global.applyIncomingMediSwiftSyncPayload(payload, 'bridge');
      }
      if (global.AcheHIS && typeof global.AcheHIS.refresh === 'function') {
        global.AcheHIS.refresh();
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function markNoteSealed(noteId) {
    try {
      const targetId = String(noteId || '').trim();
      if (!targetId || typeof global.getHistorial !== 'function') return false;
      const hist = global.getHistorial().slice();
      let found = false;
      for (let i = 0; i < hist.length; i++) {
        const item = hist[i];
        if (!item) continue;
        if (String(item.id) === targetId || String(item.folio || '') === targetId) {
          item.locked = true;
          item.estado = 'firmado';
          if (!item.sealedAt) item.sealedAt = new Date().toISOString();
          found = true;
          break;
        }
      }
      if (found && typeof global.setHistorialActivo === 'function') {
        global.setHistorialActivo(hist);
      }
      if (found && String(global.currentDocHistorialId || '') === targetId && typeof global.setFormReadonly === 'function') {
        global.setFormReadonly(true);
      }
      if (global.AcheHIS && typeof global.AcheHIS.refresh === 'function') {
        global.AcheHIS.refresh();
      }
      return found;
    } catch (e) {
      return false;
    }
  }

  global.AcheExpediente = {
    open: openHub,
    close: closeHub,
    NOTE_TYPES: NOTE_TYPES,
    REQUEST_TYPES: REQUEST_TYPES,
    STATUS: STATUS,
    resolveDocTipo: resolveDocTipo,
    labelForTipo: labelForTipo,
    patchGetFormDataIfConsent: patchGetFormDataIfConsent,
    tipoLabelForSave: tipoLabelForSave,
    ensureConsentPanel: ensureConsentPanel,
    applyConsentTemplate: applyConsentTemplate,
    saveAndPrintConsent: saveAndPrintConsent,
    ensureHospitalFormatPanel: ensureHospitalFormatPanel,
    showHospitalFormatInWorkspace: showHospitalFormatInWorkspace,
    isHospitalFormatTipo: isHospitalFormatTipo,
    saveAndPrintHospitalFormat: saveAndPrintHospitalFormat,
    startNew: startNewFromHub,
    savePatientLocal: savePatientLocal,
    markNoteSealed: markNoteSealed
  };

  global.AcheExpedienteHub = global.AcheExpediente;
  global.abrirHistorialPacienteModal = openHub;
  global.cerrarHistorialPacienteModal = closeHub;
  global.abrirExpedientePaciente = openHub;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectStyles);
  } else {
    injectStyles();
  }
})(typeof window !== 'undefined' ? window : globalThis);
