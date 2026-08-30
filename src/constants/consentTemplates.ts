/**
 * Catálogo de Plantillas Oficiales de Consentimiento Informado
 * Conforme a NOM-004-SSA3-2012 (Numeral 10.1) y NOM-024-SSA3-2012
 * Hospital Médica de la Ciudad
 */

export interface ConsentTemplate {
  id: string;
  label: string;
  icon: string;
  category: string;
  documentTitle: string;
  actoAutorizado: string;
  objetivos: string;
  riesgos: string;
  beneficios: string;
  alternativas: string;
  contingencias: string;
  declaracion: string;
}

export const CONSENT_TEMPLATES: ConsentTemplate[] = [
  {
    id: 'consent_proc',
    label: 'Procedimiento Terapéutico / Diagnóstico',
    icon: '💉',
    category: 'Procedimientos',
    documentTitle: 'CONSENTIMIENTO INFORMADO PARA PROCEDIMIENTO MÉDICO-TERAPÉUTICO',
    actoAutorizado:
      'Realización de procedimiento médico invasivo / terapéutico (curación avanzada, colocación de accesos vasculares, sondeo, punción diagnóstica, endoscopia o infiltración local) según indicación clínica.',
    objetivos:
      'Establecer diagnóstico certero, alivio del cuadro agudo, descompresión o administración parenteral directa de medicamentos indispensables para la recuperación del paciente.',
    riesgos:
      'Dolor local tolerable, equimosis, sangrado leve autolimitado, reacción adversa local al anestésico o antiséptico, riesgo mínimo de infección en el sitio de punción o manipulación.',
    beneficios:
      'Resolución rápida de la sintomatología aguda, obtención de muestras para laboratorio/patología y facilitación de la terapia médica intensiva.',
    alternativas:
      'Tratamiento médico conservador o farmacológico oral cuando resulte viable, con conocimiento de un tiempo de respuesta más prolongado.',
    contingencias:
      'En caso de sangrado persistente, síncope vasovagal o reacción adversa, el personal médico aplicará medidas inmediatas de hemostasia, oxigenoterapia y soporte hemodinámico.',
    declaracion:
      'Declaro que he recibido información clara, suficiente y comprensible sobre el procedimiento indicado, sus beneficios esperados, riesgos inherentes y alternativas. He tenido la oportunidad de hacer preguntas y aclarar todas mis dudas. Otorgo mi consentimiento libre y consciente.',
  },
  {
    id: 'consent_qx',
    label: 'Intervención Quirúrgica',
    icon: '🔪',
    category: 'Quirúrgico',
    documentTitle: 'CONSENTIMIENTO INFORMADO PARA INTERVENCIÓN QUIRÚRGICA',
    actoAutorizado:
      'Intervención quirúrgica mayor o menor (abierta, laparoscópica o mínimamente invasiva) de acuerdo con el diagnóstico clínico preoperatorio y plan quirúrgico establecido.',
    objetivos:
      'Resolución anatómica y funcional de la patología quirúrgica, resección de tejido lesionado/patológico y prevención de complicaciones graves asociadas a la evolución de la enfermedad.',
    riesgos:
      'Infección de herida quirúrgica, hemorragia trans o postoperatoria con posible requerimiento transfusional, formación de hematomas o seromas, dehiscencia de suturas, adherencias peritoneales, trombosis venosa profunda y necesidad de reintervención quirúrgica no planeada.',
    beneficios:
      'Curación definitiva o control del cuadro quirúrgico agudo, preservación de la vida y reintegración progresiva a las actividades cotidianas.',
    alternativas:
      'Manejo farmacológico o expectante cuando exista indicación, asumiendo el riesgo de progresión o complicación de la patología no intervenida.',
    contingencias:
      'Si durante el acto quirúrgico surgieran hallazgos inesperados o complicaciones no previstas que comprometan la salud o la vida del paciente, el cirujano tratante y su equipo quedan plenamente autorizados para efectuar los procedimientos quirúrgicos complementarios que juzguen necesarios.',
    declaracion:
      'Habiendo sido informado ampliamente sobre la naturaleza de la cirugía, sus riesgos y secuelas posibles, así como las contingencias que pudiesen presentarse, autorizo al equipo quirúrgico a realizar la intervención programada o de urgencia.',
  },
  {
    id: 'consent_anest',
    label: 'Procedimiento Anestésico y Sedación',
    icon: '🧪',
    category: 'Anestesiología',
    documentTitle: 'CONSENTIMIENTO INFORMADO DE ANESTESIOLOGÍA Y SEDACIÓN',
    actoAutorizado:
      'Administración de anestesia general balanceada, bloqueo neuroaxial (epidural/raquídeo), bloqueo regional periférico y/o sedación profunda monitoreada para el procedimiento programado.',
    objetivos:
      'Garantizar analgesia completa, estabilidad fisiológica, relajación muscular adecuada y confort integral durante la totalidad del procedimiento quirúrgico.',
    riesgos:
      'Cefalea postpunción, hipotensión arterial transitoria, náuseas, vómito, dolor de garganta post-intubación, reacción alérgica o idiosincrática a fármacos anestésicos, broncoespasmo, arritmias y riesgo anestésico global estimado según escala ASA.',
    beneficios:
      'Permite la ejecución quirúrgica de forma indolora, con control hemodinámico y ventilatorio estricto por médico especialista en Anestesiología.',
    alternativas:
      'Técnicas anestésicas alternativas (general vs regional vs sedación local asistida) valoradas previamente en consulta preanestésica.',
    contingencias:
      'Manejo avanzado de vía aérea difícil, soporte farmacológico inotrópico/vasopresor, reanimación cardiopulmonar avanzada y traslado a Terapia Intensiva en caso de evento adverso mayor.',
    declaracion:
      'El médico anestesiólogo me ha explicado la técnica anestésica seleccionada, sus riesgos y cuidados pre y postoperatorios. Otorgo mi consentimiento para su aplicación y para las modificaciones técnicas requeridas ante cualquier eventualidad.',
  },
  {
    id: 'consent_datos',
    label: 'Uso de Datos Clínicos (LFPDPPP)',
    icon: '🔒',
    category: 'Legal y Privacidad',
    documentTitle: 'CONSENTIMIENTO INFORMADO PARA TRATAMIENTO DE DATOS PERSONALES Y CLÍNICOS',
    actoAutorizado:
      'Tratamiento, resguardo digital y transferencia controlada de datos personales sensibles del expediente clínico para fines asistenciales, interconsultas, facturación y dictamen de aseguradoras.',
    objetivos:
      'Garantizar la confidencialidad, trazabilidad y continuidad de la atención médica hospitalaria en estricto cumplimiento de la LFPDPPP, NOM-004-SSA3-2012 y NOM-024-SSA3-2012.',
    riesgos:
      'Ninguno para la integridad física o biológica. La información se encuentra protegida mediante protocolos criptográficos y acceso exclusivo a personal de salud autorizado.',
    beneficios:
      'Acceso ágil y seguro de médicos especialistas a su historial clínico, expedición expedita de constancias médicas e informes para trámites de cobertura con aseguradoras.',
    alternativas:
      'Solicitar limitación en la transferencia de datos para fines no asistenciales mediante el ejercicio de derechos ARCO ante la Dirección Médica.',
    contingencias:
      'En situaciones de urgencia médica donde el paciente no se encuentre en condiciones de consentir, los datos clínicos serán tratados prioritariamente para salvaguardar su vida conforme a la legislación aplicable.',
    declaracion:
      'Conozco el Aviso de Privacidad de Hospital Médica de la Ciudad y autorizo el tratamiento y resguardo de mis datos clínicos sensibles exclusivamente para mi atención integral de salud.',
  },
  {
    id: 'consent_transfusion',
    label: 'Transfusión Sanguínea',
    icon: '🩸',
    category: 'Hemoderivados',
    documentTitle: 'CONSENTIMIENTO INFORMADO PARA TRANSFUSIÓN DE SANGRE Y HEMODERIVADOS',
    actoAutorizado:
      'Transfusión de hemocomponentes alogénicos (paquete globular, plasma fresco congelado, concentrados plaquetarios o crioprecipitados) conforme a las Guías Clínicas de Medicina Transfusional.',
    objetivos:
      'Restablecer la capacidad de transporte de oxígeno en sangre, reponer factores de coagulación deficientes y prevenir o tratar hemorragias masivas.',
    riesgos:
      'Reacción febril no hemolítica, reacción alérgica cutánea (urticaria), sobrecarga de volumen circulatorio (TACO), lesión pulmonar aguda asociada a transfusión (TRALI) y riesgo biológico residual extremadamente bajo tras pruebas serológicas normadas.',
    beneficios:
      'Corrección oportuna de hipoxemia tisular por anemia aguda o crónica, estabilización hemodinámica y control eficaz del sangrado.',
    alternativas:
      'Uso de cristaloides, coloides sintéticos, ácido tranexámico o estimulantes de la eritropoyesis cuando la situación clínica no sea de emergencia extrema.',
    contingencias:
      'Interrupción inmediata de la infusión ante el primer signo de reacción adversa, administración de antihistamínicos/corticoides y estudio inmunohematológico urgente de la unidad implicada.',
    declaracion:
      'Comprendo la necesidad de la transfusión indicada, los controles de calidad del Banco de Sangre y los riesgos que asumo. Otorgo mi autorización para recibir los hemoderivados indicados.',
  },
  {
    id: 'consent_alta_voluntaria',
    label: 'Alta Voluntaria / Egreso',
    icon: '🚪',
    category: 'Egreso Hospitalario',
    documentTitle: 'FORMATO DE ALTA VOLUNTARIA Y DESLINDE DE RESPONSABILIDAD MÉDICA',
    actoAutorizado:
      'Egreso voluntario del establecimiento hospitalario y suspensión de la estancia médica por decisión unilateral del paciente o su representante legal, en contra de la recomendación médica.',
    objetivos:
      'Hacer constar la decisión libre y autónoma del paciente o tutor de abandonar el hospital antes de que el médico tratante considere seguro otorgar el alta médica definitiva.',
    riesgos:
      'Riesgo inminente de deterioro clínico en domicilio sin monitoreo médico continuo, reaparición de síntomas agudos, retraso en el diagnóstico/tratamiento oportuno, complicaciones graves e inclusive riesgo de muerte evitable intrahospitalariamente.',
    beneficios:
      'Traslado al entorno familiar de acuerdo a la voluntad expresa del solicitante.',
    alternativas:
      'Permanecer en el hospital hasta completar los estudios paraclínicos, estabilización clínica y alta médica programada con plan terapéutico integral.',
    contingencias:
      'Se entrega resumen de egreso y prescripción básica de egreso. El paciente/familiar asume total responsabilidad por las consecuencias que deriven del egreso prematuro, deslindando al hospital y a su personal.',
    declaracion:
      'Habiendo sido advertido detalladamente por el médico tratante de los graves riesgos que implica abandonar el hospital en mi estado actual, decido libremente solicitar mi ALTA VOLUNTARIA, deslindando de toda responsabilidad médico-legal al hospital y a su personal.',
  },
];
