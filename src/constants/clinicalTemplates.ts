/**
 * ============================================================================
 * SIRES - Hospital Médica de la Ciudad Mexicali
 * ARCHIVO MAESTRO DE PLANTILLAS Y FORMATOS CLÍNICOS PERMANENTES
 * Apego a NOM-004-SSA3-2012 y NOM-024-SSA3-2012
 * ============================================================================
 * Este archivo contiene los textos, cláusulas, títulos y campos predeterminados
 * de cada uno de los 13 formatos clínicos oficiales del hospital.
 * Modifique los valores de este archivo para cambiar permanentemente el formato
 * en todo el sistema.
 */

export interface ClinicalTemplateField {
  id: string;
  label: string;
  defaultValue: string;
  isMultiline?: boolean;
}

export interface ClinicalTemplateDef {
  id: string;
  category: 'solicitudes' | 'notas';
  title: string;
  subtitle: string;
  norma: 'NOM-004-SSA3-2012' | 'NOM-024-SSA3-2012' | 'NOM-004 / NOM-024';
  icon: string;
  headerTitle: string;
  fields: ClinicalTemplateField[];
  defaultFields: Record<string, string>;
  footerDisclaimer?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// 🔬 1. SOLICITUDES Y ÓRDENES DIAGNÓSTICAS
// ─────────────────────────────────────────────────────────────────────────────

export const TEMPLATE_SOL_LAB: ClinicalTemplateDef = {
  id: 'sol_lab',
  category: 'solicitudes',
  title: 'Solicitud de Laboratorio Clínico',
  subtitle: 'Química sanguínea, BH, EGO, electrolitos, tiempos y reactivos',
  norma: 'NOM-004 / NOM-024',
  icon: 'FlaskConical',
  headerTitle: 'SOLICITUD DE LABORATORIO CLÍNICO Y ANÁLISIS',
  fields: [
    {
      id: 'titulo',
      label: 'Título del Documento',
      defaultValue: 'SOLICITUD DE LABORATORIO CLÍNICO Y ANÁLISIS',
    },
    {
      id: 'estudios',
      label: 'Catálogo de Estudios Solicitados',
      defaultValue:
        '• Biometría Hemática Completa con Plaquetas\n• Química Sanguínea de 6 Elementos (Glucosa, Urea, Creatinina, Ácido Úrico, Colesterol, Triglicéridos)\n• Examen General de Orina (EGO)\n• Tiempos de Coagulación (TP, TTP, INR)\n• Electrólitos Séricos (Sodio, Potasio, Cloro)\n• Pruebas de Funcionamiento Hepático (PFH)',
      isMultiline: true,
    },
    {
      id: 'diagnostico',
      label: 'Diagnóstico Presuntivo / Justificación',
      defaultValue: 'Sospecha diagnóstica / Control evolutivo hospitalario',
    },
    {
      id: 'indicacionesMuestra',
      label: 'Indicaciones para Toma de Muestra',
      defaultValue: 'Ayuno mínimo de 8 horas. Muestra matutina requerida.',
    },
    {
      id: 'prioridad',
      label: 'Prioridad de Procesamiento',
      defaultValue: 'Rutina / Urgente según estado clínico',
    },
  ],
  defaultFields: {
    titulo: 'SOLICITUD DE LABORATORIO CLÍNICO Y ANÁLISIS',
    estudios:
      '• Biometría Hemática Completa con Plaquetas\n• Química Sanguínea de 6 Elementos (Glucosa, Urea, Creatinina, Ácido Úrico, Colesterol, Triglicéridos)\n• Examen General de Orina (EGO)\n• Tiempos de Coagulación (TP, TTP, INR)\n• Electrólitos Séricos (Sodio, Potasio, Cloro)\n• Pruebas de Funcionamiento Hepático (PFH)',
    diagnostico: 'Sospecha diagnóstica / Control evolutivo hospitalario',
    indicacionesMuestra: 'Ayuno mínimo de 8 horas. Muestra matutina requerida.',
    prioridad: 'Rutina / Urgente según estado clínico',
  },
};

export const TEMPLATE_SOL_IMAGEN: ClinicalTemplateDef = {
  id: 'sol_imagen',
  category: 'solicitudes',
  title: 'Solicitud de Imagenología y Rayos X',
  subtitle: 'Radiografías, ultrasonido Doppler, tomografía axial computada (TAC)',
  norma: 'NOM-004 / NOM-024',
  icon: 'Activity',
  headerTitle: 'SOLICITUD DE ESTUDIOS DE IMAGENOLOGÍA Y RADIOLOGÍA',
  fields: [
    {
      id: 'titulo',
      label: 'Título del Documento',
      defaultValue: 'SOLICITUD DE ESTUDIOS DE IMAGENOLOGÍA Y RADIOLOGÍA',
    },
    {
      id: 'estudios',
      label: 'Estudios Radiológicos Solicitados',
      defaultValue:
        '• Radiografía de Tórax PA y Lateral\n• Radiografía Simple de Abdomen (Bipedestación y Decúbito)\n• Ultrasonido Abdominal Integral / Pélvico\n• Tomografía Axial Computarizada (TAC) Simple y Contrastada',
      isMultiline: true,
    },
    {
      id: 'regionAnatomica',
      label: 'Región Anatómica a Explorar',
      defaultValue: 'Tórax / Abdomen / Región indicada según cuadro clínico',
    },
    {
      id: 'diagnosticoPresuntivo',
      label: 'Diagnóstico Presuntivo / Hallazgo a Correlacionar',
      defaultValue: 'Estudio de extensión y correlación clínico-radiológica',
    },
    {
      id: 'indicacionesPreparacion',
      label: 'Preparación del Paciente',
      defaultValue: 'Ayuno de 6 a 8 horas. Presentar resultado de Creatinina sérica previa si requiere medio de contraste.',
    },
  ],
  defaultFields: {
    titulo: 'SOLICITUD DE ESTUDIOS DE IMAGENOLOGÍA Y RADIOLOGÍA',
    estudios:
      '• Radiografía de Tórax PA y Lateral\n• Radiografía Simple de Abdomen (Bipedestación y Decúbito)\n• Ultrasonido Abdominal Integral / Pélvico\n• Tomografía Axial Computarizada (TAC) Simple y Contrastada',
    regionAnatomica: 'Tórax / Abdomen / Región indicada según cuadro clínico',
    diagnosticoPresuntivo: 'Estudio de extensión y correlación clínico-radiológica',
    indicacionesPreparacion: 'Ayuno de 6 a 8 horas. Presentar resultado de Creatinina sérica previa si requiere medio de contraste.',
  },
};

export const TEMPLATE_SOL_INDICACIONES: ClinicalTemplateDef = {
  id: 'sol_indicaciones',
  category: 'solicitudes',
  title: 'Hoja de Indicaciones Médicas (NOM-024)',
  subtitle: 'Dieta, actividad física, soluciones IV, medicamentos y cuidados de enfermería',
  norma: 'NOM-024-SSA3-2012',
  icon: 'ClipboardList',
  headerTitle: 'HOJA DE INDICACIONES MÉDICAS HOSPITALARIAS',
  fields: [
    {
      id: 'titulo',
      label: 'Título del Documento',
      defaultValue: 'HOJA DE INDICACIONES MÉDICAS HOSPITALARIAS',
    },
    {
      id: 'dieta',
      label: '1. Dieta y Nutrición',
      defaultValue: 'Dieta blanda / según tolerancia, baja en sodio y grasas, con adecuada hidratación oral.',
    },
    {
      id: 'actividad',
      label: '2. Actividad y Posición',
      defaultValue: 'Reposo relativo en cama con cabecera elevada a 30-45 grados. Asistencia al levantarse.',
    },
    {
      id: 'solucionesIV',
      label: '3. Soluciones Parenterales / Intravenosas',
      defaultValue: 'Solución Fisiológica al 0.9% 1000 ml para pasar en 24 horas (infusión continua a 42 ml/h).',
    },
    {
      id: 'medicamentos',
      label: '4. Esquema de Medicamentos y Horarios',
      defaultValue:
        '1. Paracetamol 1g IV cada 8 horas por razón necesaria de dolor o temperatura > 38°C\n2. Omeprazol 40mg IV cada 24 horas por la mañana\n3. Metoclopramida 10mg IV cada 8 horas en caso de náusea o vómito\n4. Enoxaparina 40mg SC cada 24 horas (Tromboprofilaxis)',
      isMultiline: true,
    },
    {
      id: 'cuidadosEnfermeria',
      label: '5. Cuidados Generales de Enfermería',
      defaultValue: 'Signos vitales por turno. Monitoreo estricto de uresis horaria y balance de líquidos. Vigilar datos de alarma y estado neurológico.',
    },
    {
      id: 'otrasIndicaciones',
      label: '6. Paraclínicos y Notificaciones',
      defaultValue: 'Reportar eventualidades o cifras tensionales fuera de rango al médico tratante de guardia.',
    },
  ],
  defaultFields: {
    titulo: 'HOJA DE INDICACIONES MÉDICAS HOSPITALARIAS',
    dieta: 'Dieta blanda / según tolerancia, baja en sodio y grasas, con adecuada hidratación oral.',
    actividad: 'Reposo relativo en cama con cabecera elevada a 30-45 grados. Asistencia al levantarse.',
    solucionesIV: 'Solución Fisiológica al 0.9% 1000 ml para pasar en 24 horas (infusión continua a 42 ml/h).',
    medicamentos:
      '1. Paracetamol 1g IV cada 8 horas por razón necesaria de dolor o temperatura > 38°C\n2. Omeprazol 40mg IV cada 24 horas por la mañana\n3. Metoclopramida 10mg IV cada 8 horas en caso de náusea o vómito\n4. Enoxaparina 40mg SC cada 24 horas (Tromboprofilaxis)',
    cuidadosEnfermeria: 'Signos vitales por turno. Monitoreo estricto de uresis horaria y balance de líquidos. Vigilar datos de alarma y estado neurológico.',
    otrasIndicaciones: 'Reportar eventualidades o cifras tensionales fuera de rango al médico tratante de guardia.',
  },
};

export const TEMPLATE_SOL_INTERCONSULTA: ClinicalTemplateDef = {
  id: 'sol_interconsulta',
  category: 'solicitudes',
  title: 'Solicitud de Interconsulta Médica',
  subtitle: 'Interconsulta con formato oficial de especialidad NOM-024',
  norma: 'NOM-024-SSA3-2012',
  icon: 'Stethoscope',
  headerTitle: 'SOLICITUD DE INTERCONSULTA MÉDICA HOSPITALARIA',
  fields: [
    {
      id: 'titulo',
      label: 'Título del Documento',
      defaultValue: 'SOLICITUD DE INTERCONSULTA MÉDICA HOSPITALARIA',
    },
    {
      id: 'servicioSolicitante',
      label: 'Servicio Solicitante',
      defaultValue: 'Urgencias / Medicina Interna / Hospitalización',
    },
    {
      id: 'servicioConsultado',
      label: 'Especialidad / Servicio Consultado',
      defaultValue: 'Cirugía General / Cardiología / Traumatología / Especialidad Requerida',
    },
    {
      id: 'motivoInterconsulta',
      label: 'Motivo de la Interconsulta',
      defaultValue: 'Se solicita valoración especializada para coadyuvancia en diagnóstico de certeza y orientación del plan terapéutico.',
    },
    {
      id: 'resumenClinico',
      label: 'Resumen Clínico del Paciente',
      defaultValue: 'Paciente internado con cuadro clínico en evolución. Parámetros hemodinámicos y estudios complementarios disponibles en expediente.',
      isMultiline: true,
    },
    {
      id: 'preguntaEspecifica',
      label: 'Pregunta Clínica Específica para el Especialista',
      defaultValue: '¿Requiere intervención quirúrgica / procedimiento intervencionista o adecuación de esquema médico?',
    },
  ],
  defaultFields: {
    titulo: 'SOLICITUD DE INTERCONSULTA MÉDICA HOSPITALARIA',
    servicioSolicitante: 'Urgencias / Medicina Interna / Hospitalización',
    servicioConsultado: 'Cirugía General / Cardiología / Traumatología / Especialidad Requerida',
    motivoInterconsulta: 'Se solicita valoración especializada para coadyuvancia en diagnóstico de certeza y orientación del plan terapéutico.',
    resumenClinico: 'Paciente internado con cuadro clínico en evolución. Parámetros hemodinámicos y estudios complementarios disponibles en expediente.',
    preguntaEspecifica: '¿Requiere intervención quirúrgica / procedimiento intervencionista o adecuación de esquema médico?',
  },
};

export const TEMPLATE_SOL_CONSENTIMIENTO: ClinicalTemplateDef = {
  id: 'sol_consentimiento',
  category: 'solicitudes',
  title: 'Carta de Consentimiento Informado',
  subtitle: 'Autorización legal y bioética con testigos — NOM-004-SSA3-2012',
  norma: 'NOM-004-SSA3-2012',
  icon: 'ShieldCheck',
  headerTitle: 'CARTA DE CONSENTIMIENTO INFORMADO PARA ATENCIÓN HOSPITALARIA',
  fields: [
    {
      id: 'titulo',
      label: 'Título del Documento',
      defaultValue: 'CARTA DE CONSENTIMIENTO INFORMADO PARA ATENCIÓN HOSPITALARIA',
    },
    {
      id: 'procedimiento',
      label: 'Procedimiento o Tratamiento Propuesto',
      defaultValue: 'Atención Médica Integral, Diagnóstico Clínico, Estudios Paraclínicos y Tratamiento Hospitalario',
    },
    {
      id: 'descripcion',
      label: 'Descripción de los Procedimientos',
      defaultValue:
        'Comprende toma de muestras sanguíneas, colocación de catéter venoso periférico, administración de soluciones parenterales y medicamentos intravenosos, realización de estudios de imagenología y monitoreo cardiopulmonar continuo.',
      isMultiline: true,
    },
    {
      id: 'riesgos',
      label: 'Riesgos y Posibles Complicaciones',
      defaultValue:
        'Dolor localizado o hematoma en sitios de punción, reacciones alérgicas no previsibles a medicamentos o medios de contraste, flebitis en accesos vasculares, o variaciones en la respuesta terapéutica.',
      isMultiline: true,
    },
    {
      id: 'beneficios',
      label: 'Beneficios Esperados',
      defaultValue: 'Estabilización hemodinámica, diagnóstico etiológico oportuno, alivio de síntomas y prevención de complicaciones mayores.',
    },
    {
      id: 'alternativas',
      label: 'Alternativas de Tratamiento',
      defaultValue: 'Tratamiento ambulatorio bajo estricta vigilancia o traslado voluntario a otra institución de salud.',
    },
    {
      id: 'declaracion',
      label: 'Declaración Legal del Paciente o Tutor',
      defaultValue:
        'Declaro que he sido informado con claridad sobre mi padecimiento, el objetivo del tratamiento, sus riesgos y beneficios. Se me han respondido todas las dudas a entera satisfacción, otorgando mi consentimiento de manera libre y voluntaria.',
      isMultiline: true,
    },
  ],
  defaultFields: {
    titulo: 'CARTA DE CONSENTIMIENTO INFORMADO PARA ATENCIÓN HOSPITALARIA',
    procedimiento: 'Atención Médica Integral, Diagnóstico Clínico, Estudios Paraclínicos y Tratamiento Hospitalario',
    descripcion:
      'Comprende toma de muestras sanguíneas, colocación de catéter venoso periférico, administración de soluciones parenterales y medicamentos intravenosos, realización de estudios de imagenología y monitoreo cardiopulmonar continuo.',
    riesgos:
      'Dolor localizado o hematoma en sitios de punción, reacciones alérgicas no previsibles a medicamentos o medios de contraste, flebitis en accesos vasculares, o variaciones en la respuesta terapéutica.',
    beneficios: 'Estabilización hemodinámica, diagnóstico etiológico oportuno, alivio de síntomas y prevención de complicaciones mayores.',
    alternativas: 'Tratamiento ambulatorio bajo estricta vigilancia o traslado voluntario a otra institución de salud.',
    declaracion:
      'Declaro que he sido informado con claridad sobre mi padecimiento, el objetivo del tratamiento, sus riesgos y beneficios. Se me han respondido todas las dudas a entera satisfacción, otorgando mi consentimiento de manera libre y voluntaria.',
  },
};

export const TEMPLATE_SOL_ENFERMERIA: ClinicalTemplateDef = {
  id: 'sol_enfermeria',
  category: 'solicitudes',
  title: 'Hoja de Enfermería / Kardex',
  subtitle: 'Registro de turno, administración horaria y cuidados generales',
  norma: 'NOM-004-SSA3-2012',
  icon: 'FileText',
  headerTitle: 'HOJA DE REGISTRO CLÍNICO Y CUIDADOS DE ENFERMERÍA (KARDEX)',
  fields: [
    {
      id: 'titulo',
      label: 'Título del Documento',
      defaultValue: 'HOJA DE REGISTRO CLÍNICO Y CUIDADOS DE ENFERMERÍA (KARDEX)',
    },
    {
      id: 'turno',
      label: 'Turno de Enfermería',
      defaultValue: 'Matutino (07:00 - 15:00) / Vespertino (15:00 - 22:00) / Nocturno',
    },
    {
      id: 'cuidadosGenerales',
      label: 'Cuidados Generales y Confort',
      defaultValue: 'Aseo bucal, baño en cama / regadera, cambios de posición cada 2 horas para prevención de UPP, cuidado de accesos vasculares.',
    },
    {
      id: 'controlLiquidos',
      label: 'Control de Líquidos y Diuresis',
      defaultValue: 'Ingresos por vía oral y soluciones parenterales cuantificados. Egresos: diuresis horaria, drenajes y evacuaciones registradas.',
    },
    {
      id: 'notasObservacion',
      label: 'Notas de Evolución de Enfermería',
      defaultValue: 'Paciente consciente, orientado, hemodinámicamente estable. Se administran medicamentos según horario sin reacciones adversas.',
      isMultiline: true,
    },
  ],
  defaultFields: {
    titulo: 'HOJA DE REGISTRO CLÍNICO Y CUIDADOS DE ENFERMERÍA (KARDEX)',
    turno: 'Matutino (07:00 - 15:00) / Vespertino (15:00 - 22:00) / Nocturno',
    cuidadosGenerales: 'Aseo bucal, baño en cama / regadera, cambios de posición cada 2 horas para prevención de UPP, cuidado de accesos vasculares.',
    controlLiquidos: 'Ingresos por vía oral y soluciones parenterales cuantificados. Egresos: diuresis horaria, drenajes y evacuaciones registradas.',
    notasObservacion: 'Paciente consciente, orientado, hemodinámicamente estable. Se administran medicamentos según horario sin reacciones adversas.',
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// 📄 2. GENERACIÓN DE NOTAS CLÍNICAS
// ─────────────────────────────────────────────────────────────────────────────

export const TEMPLATE_NOTA_EVOLUCION: ClinicalTemplateDef = {
  id: 'nota_evolucion',
  category: 'notas',
  title: 'Nota de Evolución Médica (SOAP)',
  subtitle: 'Seguimiento diario con estructura Subjetivo, Objetivo, Análisis y Plan',
  norma: 'NOM-004-SSA3-2012',
  icon: 'Activity',
  headerTitle: 'NOTA DE EVOLUCIÓN MÉDICA HOSPITALARIA (SOAP)',
  fields: [
    {
      id: 'titulo',
      label: 'Título de la Nota',
      defaultValue: 'NOTA DE EVOLUCIÓN MÉDICA HOSPITALARIA (SOAP)',
    },
    {
      id: 'subjetivo',
      label: 'S — Subjetivo (Interrogatorio y Evolución referida)',
      defaultValue:
        'Paciente refiere adecuada evolución clínica, con disminución progresiva del dolor y adecuado descanso nocturno. Tolera adecuadamente la vía oral sin náusea ni dolor abdominal.',
      isMultiline: true,
    },
    {
      id: 'objetivo',
      label: 'O — Objetivo (Exploración física y Paraclínicos)',
      defaultValue:
        'Consciente, orientado en tiempo, espacio y persona. Facies relajada. Normocéfalo. Mucosas orales bien hidratadas. Tórax normolíneo, adecuada amplexión y amplexación, campos pulmonares limpios y bien ventilados sin estertores. Ruidos cardíacos rítmicos, de buen tono e intensidad, sin soplos. Abdomen blando, depresible, no doloroso a la palpación, ruidos hidroaéreos normales. Extremidades íntegras, simétricas, sin edema, pulsos periféricos presentes y llenado capilar de 2 segundos.',
      isMultiline: true,
    },
    {
      id: 'analisis',
      label: 'A — Análisis (Juicio clínico y Diagnóstico)',
      defaultValue: 'Paciente con evolución clínica y hemodinámica favorable, respondiendo de forma óptima al tratamiento médico instaurado.',
      isMultiline: true,
    },
    {
      id: 'plan',
      label: 'P — Plan Terapéutico y Manejo',
      defaultValue:
        '1. Continuar esquema farmacológico actual.\n2. Mantener vigilancia de constantes vitales por turno.\n3. Correlacionar con resultados paraclínicos pendientes.\n4. Valorar pase a manejo ambulatorio / alta según evolución.',
      isMultiline: true,
    },
    {
      id: 'pronostico',
      label: 'Pronóstico (Vida y Función)',
      defaultValue: 'Bueno para la vida y bueno para la función.',
    },
  ],
  defaultFields: {
    titulo: 'NOTA DE EVOLUCIÓN MÉDICA HOSPITALARIA (SOAP)',
    subjetivo:
      'Paciente refiere adecuada evolución clínica, con disminución progresiva del dolor y adecuado descanso nocturno. Tolera adecuadamente la vía oral sin náusea ni dolor abdominal.',
    objetivo:
      'Consciente, orientado en tiempo, espacio y persona. Facies relajada. Normocéfalo. Mucosas orales bien hidratadas. Tórax normolíneo, adecuada amplexión y amplexación, campos pulmonares limpios y bien ventilados sin estertores. Ruidos cardíacos rítmicos, de buen tono e intensidad, sin soplos. Abdomen blando, depresible, no doloroso a la palpación, ruidos hidroaéreos normales. Extremidades íntegras, simétricas, sin edema, pulsos periféricos presentes y llenado capilar de 2 segundos.',
    analisis: 'Paciente con evolución clínica y hemodinámica favorable, respondiendo de forma óptima al tratamiento médico instaurado.',
    plan: '1. Continuar esquema farmacológico actual.\n2. Mantener vigilancia de constantes vitales por turno.\n3. Correlacionar con resultados paraclínicos pendientes.\n4. Valorar pase a manejo ambulatorio / alta según evolución.',
    pronostico: 'Bueno para la vida y bueno para la función.',
  },
};

export const TEMPLATE_NOTA_INGRESO: ClinicalTemplateDef = {
  id: 'nota_ingreso',
  category: 'notas',
  title: 'Nota de Valoración Inicial / Ingreso',
  subtitle: 'Historia clínica y valoración integral de primer contacto',
  norma: 'NOM-004-SSA3-2012',
  icon: 'User',
  headerTitle: 'NOTA DE VALORACIÓN MÉDICA INICIAL / INGRESO HOSPITALARIO',
  fields: [
    {
      id: 'titulo',
      label: 'Título de la Nota',
      defaultValue: 'NOTA DE VALORACIÓN MÉDICA INICIAL / INGRESO HOSPITALARIO',
    },
    {
      id: 'motivoIngreso',
      label: 'Motivo de Ingreso Hospitalario',
      defaultValue: 'Ingreso al servicio hospitalario para estudio, estabilización hemodinámica y tratamiento integral.',
    },
    {
      id: 'resumenPadecimiento',
      label: 'Resumen del Padecimiento Actual',
      defaultValue:
        'Inicia su padecimiento actual horas previas a su arribo con sintomatología aguda caracterizada por dolor y malestar general, motivo por el cual acude a esta unidad hospitalaria para su atención.',
      isMultiline: true,
    },
    {
      id: 'exploracionFisica',
      label: 'Exploración Física de Ingreso',
      defaultValue:
        'Habitus exterior acorde a edad cronológica, consciente, orientado, fascies álgica leve. Signos vitales con cifras estables. Tórax y abdomen sin datos de abdomen agudo ni compromiso pleuropulmonar. Extremidades con pulsos simétricos.',
      isMultiline: true,
    },
    {
      id: 'diagnosticoIngreso',
      label: 'Diagnóstico(s) de Ingreso (CIE-10)',
      defaultValue: 'Diagnóstico clínico en estudio / estabilización.',
    },
    {
      id: 'planManejo',
      label: 'Plan de Manejo y Hospitalización',
      defaultValue: 'Hospitalización en cama asignada, toma de estudios de laboratorio e imagen de control, inicio de esquema parenteral y vigilancia estrecha.',
      isMultiline: true,
    },
  ],
  defaultFields: {
    titulo: 'NOTA DE VALORACIÓN MÉDICA INICIAL / INGRESO HOSPITALARIO',
    motivoIngreso: 'Ingreso al servicio hospitalario para estudio, estabilización hemodinámica y tratamiento integral.',
    resumenPadecimiento:
      'Inicia su padecimiento actual horas previas a su arribo con sintomatología aguda caracterizada por dolor y malestar general, motivo por el cual acude a esta unidad hospitalaria para su atención.',
    exploracionFisica:
      'Habitus exterior acorde a edad cronológica, consciente, orientado, fascies álgica leve. Signos vitales con cifras estables. Tórax y abdomen sin datos de abdomen agudo ni compromiso pleuropulmonar. Extremidades con pulsos simétricos.',
    diagnosticoIngreso: 'Diagnóstico clínico en estudio / estabilización.',
    planManejo: 'Hospitalización en cama asignada, toma de estudios de laboratorio e imagen de control, inicio de esquema parenteral y vigilancia estrecha.',
  },
};

export const TEMPLATE_NOTA_EGRESO: ClinicalTemplateDef = {
  id: 'nota_egreso',
  category: 'notas',
  title: 'Nota de Egreso / Alta Hospitalaria',
  subtitle: 'Resumen de estancia, procedimientos realizados y recomendaciones de alta',
  norma: 'NOM-004-SSA3-2012',
  icon: 'Heart',
  headerTitle: 'NOTA DE EGRESO Y ALTA HOSPITALARIA',
  fields: [
    {
      id: 'titulo',
      label: 'Título de la Nota',
      defaultValue: 'NOTA DE EGRESO Y ALTA HOSPITALARIA',
    },
    {
      id: 'motivoEgreso',
      label: 'Motivo de Egreso / Condición al Alta',
      defaultValue: 'Máxima mejoría clínica / Curación / Alta médica por evolución satisfactoria.',
    },
    {
      id: 'diasEstancia',
      label: 'Días de Estancia Hospitalaria',
      defaultValue: '2 días',
    },
    {
      id: 'diagnosticoFinal',
      label: 'Diagnóstico(s) Final(es) de Egreso',
      defaultValue: 'Diagnóstico principal resuelto y controlado satisfactoriamente.',
    },
    {
      id: 'resumenEstancia',
      label: 'Resumen Clínico de la Estancia y Tratamientos Realizados',
      defaultValue:
        'Durante su internamiento el paciente recibió manejo médico hospitalario integral con soluciones parenterales y farmacoterapia intravenosa, presentando resolución de su cuadro y estabilidad en sus constantes vitales sin complicaciones.',
      isMultiline: true,
    },
    {
      id: 'medicamentosAlta',
      label: 'Manejo Farmacológico Ambulatorio (Receta de Alta)',
      defaultValue: 'Se expide receta médica institucional adjunta con medicamentos orales por los días indicados.',
    },
    {
      id: 'recomendacionesGenerales',
      label: 'Instrucciones Higiénico-Dietéticas y Cuidados en Domicilio',
      defaultValue: 'Reposo relativo en domicilio por 5 días, dieta blanda rica en líquidos y fibra, evitar esfuerzos físicos pesados.',
    },
    {
      id: 'datosAlarma',
      label: 'Datos de Alarma y Cita de Control',
      defaultValue:
        'Acudir de inmediato al servicio de Urgencias en caso de: fiebre > 38.3°C, dolor persistente de difícil control, sangrado, vómito incoercible o dificultad para respirar. Cita de revisión en consulta externa en 7 días.',
      isMultiline: true,
    },
  ],
  defaultFields: {
    titulo: 'NOTA DE EGRESO Y ALTA HOSPITALARIA',
    motivoEgreso: 'Máxima mejoría clínica / Curación / Alta médica por evolución satisfactoria.',
    diasEstancia: '2 días',
    diagnosticoFinal: 'Diagnóstico principal resuelto y controlado satisfactoriamente.',
    resumenEstancia:
      'Durante su internamiento el paciente recibió manejo médico hospitalario integral con soluciones parenterales y farmacoterapia intravenosa, presentando resolución de su cuadro y estabilidad en sus constantes vitales sin complicaciones.',
    medicamentosAlta: 'Se expide receta médica institucional adjunta con medicamentos orales por los días indicados.',
    recomendacionesGenerales: 'Reposo relativo en domicilio por 5 días, dieta blanda rica en líquidos y fibra, evitar esfuerzos físicos pesados.',
    datosAlarma:
      'Acudir de inmediato al servicio de Urgencias en caso de: fiebre > 38.3°C, dolor persistente de difícil control, sangrado, vómito incoercible o dificultad para respirar. Cita de revisión en consulta externa en 7 días.',
  },
};

export const TEMPLATE_NOTA_QUIRURGICA: ClinicalTemplateDef = {
  id: 'nota_quirurgica',
  category: 'notas',
  title: 'Nota Quirúrgica / Preanestésica',
  subtitle: 'Clasificación ASA, cirujano, anestesiólogo, técnica y balance transoperatorio',
  norma: 'NOM-004-SSA3-2012',
  icon: 'Activity',
  headerTitle: 'NOTA MÉDICA QUIRÚRGICA Y PROTOCOLO PREANESTÉSICO',
  fields: [
    {
      id: 'titulo',
      label: 'Título de la Nota',
      defaultValue: 'NOTA MÉDICA QUIRÚRGICA Y PROTOCOLO PREANESTÉSICO',
    },
    {
      id: 'tipoNota',
      label: 'Tipo de Nota Quirúrgica',
      defaultValue: 'Nota Preoperatoria / Transoperatoria / Postquirúrgica Inmediata',
    },
    {
      id: 'procedimientoProgramado',
      label: 'Procedimiento Quirúrgico Realizado',
      defaultValue: 'Procedimiento quirúrgico programado bajo técnica aséptica y antisepsia estándar',
    },
    {
      id: 'clasificacionAsa',
      label: 'Clasificación de Riesgo ASA (American Society of Anesthesiologists)',
      defaultValue: 'ASA II — Paciente con patología sistémica leve y controlada',
    },
    {
      id: 'tipoAnestesia',
      label: 'Técnica Anestésica Empleada',
      defaultValue: 'Anestesia General Balanceada / Bloqueo Regional Neuroaxial',
    },
    {
      id: 'hallazgosQuirurgicos',
      label: 'Hallazgos Transoperatorios y Técnica',
      defaultValue: 'Identificación correcta de planos anatómicos, disección atraumática, hemostasia adecuada y verificación de piezas operatorias.',
      isMultiline: true,
    },
    {
      id: 'sangradoAproximado',
      label: 'Sangrado Transoperatorio Estimado',
      defaultValue: '50 a 100 ml aproximadamente (Mínimo)',
    },
    {
      id: 'cuentaGasas',
      label: 'Verificación de Material Quirúrgico y Gasas',
      defaultValue: 'Cuenta de gasas, compresas e instrumental quirúrgico reportada completa y verificada por enfermería instrumentista y circulante.',
    },
  ],
  defaultFields: {
    titulo: 'NOTA MÉDICA QUIRÚRGICA Y PROTOCOLO PREANESTÉSICO',
    tipoNota: 'Nota Preoperatoria / Transoperatoria / Postquirúrgica Inmediata',
    procedimientoProgramado: 'Procedimiento quirúrgico programado bajo técnica aséptica y antisepsia estándar',
    clasificacionAsa: 'ASA II — Paciente con patología sistémica leve y controlada',
    tipoAnestesia: 'Anestesia General Balanceada / Bloqueo Regional Neuroaxial',
    hallazgosQuirurgicos: 'Identificación correcta de planos anatómicos, disección atraumática, hemostasia adecuada y verificación de piezas operatorias.',
    sangradoAproximado: '50 a 100 ml aproximadamente (Mínimo)',
    cuentaGasas: 'Cuenta de gasas, compresas e instrumental quirúrgico reportada completa y verificada por enfermería instrumentista y circulante.',
  },
};

export const TEMPLATE_NOTA_RECETA: ClinicalTemplateDef = {
  id: 'nota_receta',
  category: 'notas',
  title: 'Receta Médica Oficial membretada',
  subtitle: 'Formato membretado media carta institucional (2 por hoja)',
  norma: 'NOM-004-SSA3-2012',
  icon: 'FileText',
  headerTitle: 'RECETA MÉDICA INSTITUCIONAL',
  fields: [
    {
      id: 'titulo',
      label: 'Título del Documento',
      defaultValue: 'RECETA MÉDICA INSTITUCIONAL',
    },
    {
      id: 'prescripcion',
      label: 'Prescripción de Medicamentos (Fármaco, Presentación, Dosis y Duración)',
      defaultValue:
        '1. Paracetamol tabletas 500 mg — Tomar 1 tableta vía oral cada 8 horas por 3 a 5 días.\n2. Ibuprofeno tabletas 400 mg — Tomar 1 tableta vía oral cada 8 horas con alimentos en caso de dolor moderado.\n3. Omeprazol cápsulas 20 mg — Tomar 1 cápsula vía oral en ayunas cada 24 horas por 7 días.',
      isMultiline: true,
    },
    {
      id: 'indicacionesGenerales',
      label: 'Indicaciones Higiénico-Dietéticas',
      defaultValue: 'Tomar abundantes líquidos, evitar comidas grasosas o irritantes, guardar reposo y evitar la automedicación.',
      isMultiline: true,
    },
    {
      id: 'vigencia',
      label: 'Vigencia de la Prescripción',
      defaultValue: 'Esta receta es válida por 30 días naturales a partir de su fecha de expedición.',
    },
  ],
  defaultFields: {
    titulo: 'RECETA MÉDICA INSTITUCIONAL',
    prescripcion:
      '1. Paracetamol tabletas 500 mg — Tomar 1 tableta vía oral cada 8 horas por 3 a 5 días.\n2. Ibuprofeno tabletas 400 mg — Tomar 1 tableta vía oral cada 8 horas con alimentos en caso de dolor moderado.\n3. Omeprazol cápsulas 20 mg — Tomar 1 cápsula vía oral en ayunas cada 24 horas por 7 días.',
    indicacionesGenerales: 'Tomar abundantes líquidos, evitar comidas grasosas o irritantes, guardar reposo y evitar la automedicación.',
    vigencia: 'Esta receta es válida por 30 días naturales a partir de su fecha de expedición.',
  },
};

export const TEMPLATE_NOTA_RESUMEN: ClinicalTemplateDef = {
  id: 'nota_resumen',
  category: 'notas',
  title: 'Resumen Médico de Atención (Derechohabiencia)',
  subtitle: 'Constancia médica para aseguradora, empresa o derechohabiencia',
  norma: 'NOM-004-SSA3-2012',
  icon: 'FileText',
  headerTitle: 'RESUMEN MÉDICO CLÍNICO DE ATENCIÓN HOSPITALARIA',
  fields: [
    {
      id: 'titulo',
      label: 'Título del Documento',
      defaultValue: 'RESUMEN MÉDICO CLÍNICO DE ATENCIÓN HOSPITALARIA',
    },
    {
      id: 'destinatario',
      label: 'Destinatario del Documento',
      defaultValue: 'A QUIEN CORRESPONDA / ASEGURADORA / EMPRESA / INSTITUCIÓN DE SALUD',
    },
    {
      id: 'cuerpoResumen',
      label: 'Cuerpo del Resumen Médico',
      defaultValue:
        'Por medio de la presente se hace constar que el paciente estuvo bajo atención, vigilancia y tratamiento médico en esta unidad hospitalaria por cuadro clínico diagnosticado oportunamente, habiendo recibido manejo integral y alcanzado estabilidad hemodinámica satisfactoria.',
      isMultiline: true,
    },
    {
      id: 'diasReposo',
      label: 'Recomendación de Días de Reposo e Incapacidad',
      defaultValue: 'Se recomiendan 3 a 5 días de reposo médico a partir de la fecha de expedición.',
    },
    {
      id: 'observaciones',
      label: 'Cláusula de Validez y Observaciones',
      defaultValue: 'Documento expedido a solicitud de la parte interesada para los fines legales, administrativos o laborales que a su derecho convengan.',
    },
  ],
  defaultFields: {
    titulo: 'RESUMEN MÉDICO CLÍNICO DE ATENCIÓN HOSPITALARIA',
    destinatario: 'A QUIEN CORRESPONDA / ASEGURADORA / EMPRESA / INSTITUCIÓN DE SALUD',
    cuerpoResumen:
      'Por medio de la presente se hace constar que el paciente estuvo bajo atención, vigilancia y tratamiento médico en esta unidad hospitalaria por cuadro clínico diagnosticado oportunamente, habiendo recibido manejo integral y alcanzado estabilidad hemodinámica satisfactoria.',
    diasReposo: 'Se recomiendan 3 a 5 días de reposo médico a partir de la fecha de expedición.',
    observaciones: 'Documento expedido a solicitud de la parte interesada para los fines legales, administrativos o laborales que a su derecho convengan.',
  },
};

export const TEMPLATE_NOTA_TRIAGE: ClinicalTemplateDef = {
  id: 'nota_triage',
  category: 'notas',
  title: 'Evaluación Inicial de Triage',
  subtitle: 'Clasificación de gravedad, signos vitales, PAM e índice de choque',
  norma: 'NOM-004-SSA3-2012',
  icon: 'Activity',
  headerTitle: 'EVALUACIÓN CLÍNICA INICIAL DE TRIAGE Y RECEPCIÓN DE URGENCIAS',
  fields: [
    {
      id: 'titulo',
      label: 'Título del Documento',
      defaultValue: 'EVALUACIÓN CLÍNICA INICIAL DE TRIAGE Y RECEPCIÓN DE URGENCIAS',
    },
    {
      id: 'nivelUrgencia',
      label: 'Nivel de Gravedad / Clasificación Triage (Escala Manchester / RAC)',
      defaultValue: 'Nivel III — Urgencia Relativa / Código Amarillo (Tiempo de atención estimado < 30 minutos)',
    },
    {
      id: 'motivoConsultaTriage',
      label: 'Motivo de Consulta en Triage',
      defaultValue: 'Paciente acude al servicio de urgencias por sintomatología aguda para valoración y clasificación médica.',
    },
    {
      id: 'signosVitales',
      label: 'Constantes Vitales en Recepción',
      defaultValue: 'T/A: 120/80 mmHg · FC: 78 lpm · FR: 18 rpm · Temp: 36.5 °C · SpO2: 98% · Glucosa: 95 mg/dL · PAM: 93.3 mmHg · Índice de Choque: 0.65',
    },
    {
      id: 'evaluacionPrimaria',
      label: 'Evaluación Primaria (ABCDE)',
      defaultValue: 'Vía aérea permeable sin compromiso, adecuada mecánica ventilatoria, pulsos periféricos rítmicos y simétricos, estado de alerta íntegro sin focalización neurológica.',
      isMultiline: true,
    },
    {
      id: 'destinoAsignado',
      label: 'Área Asignada de Atención',
      defaultValue: 'Consultorio de Urgencias / Área de Observación Adultos.',
    },
  ],
  defaultFields: {
    titulo: 'EVALUACIÓN CLÍNICA INICIAL DE TRIAGE Y RECEPCIÓN DE URGENCIAS',
    nivelUrgencia: 'Nivel III — Urgencia Relativa / Código Amarillo (Tiempo de atención estimado < 30 minutos)',
    motivoConsultaTriage: 'Paciente acude al servicio de urgencias por sintomatología aguda para valoración y clasificación médica.',
    signosVitales: 'T/A: 120/80 mmHg · FC: 78 lpm · FR: 18 rpm · Temp: 36.5 °C · SpO2: 98% · Glucosa: 95 mg/dL · PAM: 93.3 mmHg · Índice de Choque: 0.65',
    evaluacionPrimaria: 'Vía aérea permeable sin compromiso, adecuada mecánica ventilatoria, pulsos periféricos rítmicos y simétricos, estado de alerta íntegro sin focalización neurológica.',
    destinoAsignado: 'Consultorio de Urgencias / Área de Observación Adultos.',
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// 🗂️ CATÁLOGO MAESTRO CONSOLIDADO (13 FORMATOS)
// ─────────────────────────────────────────────────────────────────────────────

export const ALL_CLINICAL_TEMPLATES: ClinicalTemplateDef[] = [
  // Solicitudes y Órdenes
  TEMPLATE_SOL_LAB,
  TEMPLATE_SOL_IMAGEN,
  TEMPLATE_SOL_INDICACIONES,
  TEMPLATE_SOL_INTERCONSULTA,
  TEMPLATE_SOL_CONSENTIMIENTO,
  TEMPLATE_SOL_ENFERMERIA,
  // Notas Clínicas
  TEMPLATE_NOTA_EVOLUCION,
  TEMPLATE_NOTA_INGRESO,
  TEMPLATE_NOTA_EGRESO,
  TEMPLATE_NOTA_QUIRURGICA,
  TEMPLATE_NOTA_RECETA,
  TEMPLATE_NOTA_RESUMEN,
  TEMPLATE_NOTA_TRIAGE,
];
