/**
 * Formatos Madre Inmutables de AcheSwift (NOM-004 / NOM-024)
 * Contiene la definición oficial inalterable de los 10 formatos clínicos primarios,
 * encabezados por la Historia Clínica de 184 campos nativos.
 */

import type { MasterSchema, MasterSchemaSection, MasterSchemaField } from './types';

// ============================================================================
// 1. HISTORIA CLÍNICA GENERAL ADULTOS (184 Campos Nativos AcheSwift)
// ============================================================================

const HC_SECTIONS: MasterSchemaSection[] = [
  { id: 'sec_ficha', title: '1. Ficha de Identificación', order: 1, locked: true, nomCode: 'NOM004_5.1' },
  { id: 'sec_motivo', title: '2. Motivo de Consulta', order: 2, locked: true, nomCode: 'NOM004_5.2' },
  { id: 'sec_padecimiento', title: '3. Padecimiento Actual', order: 3, locked: true, nomCode: 'NOM004_5.3' },
  { id: 'sec_ahf', title: '4. Antecedentes Heredofamiliares', order: 4, locked: true, nomCode: 'NOM004_5.4' },
  { id: 'sec_apnp', title: '5. Antecedentes Personales No Patológicos', order: 5, locked: true, nomCode: 'NOM004_5.5' },
  { id: 'sec_app', title: '6. Antecedentes Personales Patológicos', order: 6, locked: true, nomCode: 'NOM004_5.6' },
  { id: 'sec_go', title: '7. Antecedentes Gineco-Obstétricos', order: 7, locked: true, nomCode: 'NOM004_5.7' },
  { id: 'sec_aparatos_sistemas', title: '8. Interrogatorio por Aparatos y Sistemas', order: 8, locked: true, nomCode: 'NOM004_5.8' },
  { id: 'sec_somatometria', title: '9. Somatometría y Signos Vitales', order: 9, locked: true, nomCode: 'NOM004_5.9' },
  { id: 'sec_exploracion', title: '10. Exploración Física', order: 10, locked: true, nomCode: 'NOM004_5.10' },
  { id: 'sec_estudios', title: '11. Estudios de Laboratorio y Gabinete', order: 11, locked: true, nomCode: 'NOM004_5.11' },
  { id: 'sec_dx', title: '12. Diagnóstico o Problemas Clínicos', order: 12, locked: true, nomCode: 'NOM004_5.12' },
  { id: 'sec_pronostico', title: '13. Pronóstico', order: 13, locked: true, nomCode: 'NOM004_5.13' },
  { id: 'sec_plan', title: '14. Plan de Tratamiento e Indicaciones', order: 14, locked: true, nomCode: 'NOM004_5.14' },
  { id: 'sec_incapacidad', title: '15. Incapacidad y Rehabilitación', order: 15, locked: false, nomCode: 'NOM004_OPT' },
  { id: 'sec_firma', title: '16. Datos del Médico Tratante y Firma', order: 16, locked: true, nomCode: 'NOM004_5.15' },
];

const IPAS_CHECKBOX_IDS = [
  // Digestivo (9)
  'dig_dolor', 'dig_naus', 'dig_vom', 'dig_diar', 'dig_estr', 'dig_agr', 'dig_dist', 'dig_mel', 'dig_hem',
  // Respiratorio (6)
  'resp_tos', 'resp_disn', 'resp_dolor', 'resp_exp', 'resp_hem', 'resp_sib',
  // Cardiovascular (6)
  'cv_palp', 'cv_dolor', 'cv_disn', 'cv_edema', 'cv_sinc', 'cv_clau',
  // Genitourinario (7)
  'gu_disu', 'gu_pola', 'gu_hem', 'gu_sec', 'gu_inc', 'gu_lumb', 'gu_disp',
  // Sistema Nervioso (7)
  'sn_cef', 'sn_mar', 'sn_ver', 'sn_conv', 'sn_par', 'sn_deb', 'sn_vis',
  // Músculo-esquelético (6)
  'me_mia', 'me_art', 'me_rig', 'me_lim', 'me_con', 'me_dol',
  // Endocrino (5)
  'en_poliu', 'en_polid', 'en_polif', 'en_peso', 'en_temp',
  // Piel (5)
  'piel_pru', 'piel_eru', 'piel_ulc', 'piel_col', 'piel_cab',
  // Hematológico (4)
  'hem_sang', 'hem_equ', 'hem_pet', 'hem_ade',
] as const;

const IPAS_SUBFIELDS: MasterSchemaField[] = IPAS_CHECKBOX_IDS.flatMap((id) => [
  { id: `${id}_evol`, label: `${id} (evolución)`, type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: `${id}_det`, label: `${id} (detalle)`, type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 8 },
]);

const HC_FIELDS: MasterSchemaField[] = [
  // 1. Ficha de identificación (campos base + siniestro/aseguradora)
  { id: 'nombre', label: 'Nombre Completo', type: 'text', sectionId: 'sec_ficha', required: false, gridColSpan: 12 },
  { id: 'apellido_paterno', label: 'Apellido Paterno', type: 'text', sectionId: 'sec_ficha', required: true, nomObligatory: true, gridColSpan: 4 },
  { id: 'apellido_materno', label: 'Apellido Materno', type: 'text', sectionId: 'sec_ficha', required: false, nomObligatory: true, gridColSpan: 4 },
  { id: 'nombres', label: 'Nombre(s)', type: 'text', sectionId: 'sec_ficha', required: true, nomObligatory: true, gridColSpan: 4 },
  { id: 'expediente', label: 'Aseguradora / Tipo de Atención', type: 'text', sectionId: 'sec_ficha', required: true, nomObligatory: true, gridColSpan: 3 },
  { id: 'fecha_hc', label: 'Fecha de Elaboración', type: 'date', sectionId: 'sec_ficha', required: true, nomObligatory: true, gridColSpan: 3 },
  { id: 'fnac', label: 'Fecha de Nacimiento', type: 'date', sectionId: 'sec_ficha', required: true, nomObligatory: true, gridColSpan: 3 },
  { id: 'edad', label: 'Edad', type: 'number', sectionId: 'sec_ficha', required: true, nomObligatory: true, gridColSpan: 3 },
  { id: 'curp', label: 'CURP', type: 'text', sectionId: 'sec_ficha', required: false, nomObligatory: true, gridColSpan: 4 },
  { id: 'genero', label: 'Género / Sexo', type: 'select', sectionId: 'sec_ficha', required: true, nomObligatory: true, options: ['Femenino', 'Masculino', 'Otro'], gridColSpan: 2 },
  { id: 'tel', label: 'Teléfono de Contacto', type: 'text', sectionId: 'sec_ficha', required: false, gridColSpan: 3 },
  { id: 'direccion', label: 'Domicilio Completo', type: 'text', sectionId: 'sec_ficha', required: false, nomObligatory: true, gridColSpan: 6 },
  { id: 'correo', label: 'Correo Electrónico', type: 'text', sectionId: 'sec_ficha', required: false, gridColSpan: 4 },
  { id: 'etnico', label: 'Grupo Étnico / Lengua Indígena', type: 'text', sectionId: 'sec_ficha', required: false, gridColSpan: 4 },
  { id: 'origen', label: 'Lugar de Origen', type: 'text', sectionId: 'sec_ficha', required: false, gridColSpan: 4 },
  { id: 'ocupacion', label: 'Ocupación', type: 'text', sectionId: 'sec_ficha', required: false, nomObligatory: true, gridColSpan: 4 },
  { id: 'ecivil', label: 'Estado Civil', type: 'select', sectionId: 'sec_ficha', required: false, options: ['Soltero(a)', 'Casado(a)', 'Unión libre', 'Divorciado(a)', 'Viudo(a)'], gridColSpan: 4 },
  { id: 'religion', label: 'Religión', type: 'text', sectionId: 'sec_ficha', required: false, gridColSpan: 4 },
  { id: 'escolaridad', label: 'Escolaridad', type: 'text', sectionId: 'sec_ficha', required: false, gridColSpan: 4 },
  { id: 'hemotipo', label: 'Grupo y Factor Rh', type: 'text', sectionId: 'sec_ficha', required: false, nomObligatory: true, gridColSpan: 3 },
  { id: 'fuente', label: 'Fuente de Información / Informante', type: 'text', sectionId: 'sec_ficha', required: false, gridColSpan: 5 },
  { id: 'servicio', label: 'Servicio Hospitalario', type: 'text', sectionId: 'sec_ficha', required: false, gridColSpan: 4 },
  { id: 'alergias_lista', label: 'Alergias Conocidas', type: 'text', sectionId: 'sec_ficha', required: true, nomObligatory: true, gridColSpan: 12 },
  { id: 'clave_afiliacion', label: 'Clave de Afiliación / Seguridad Social', type: 'text', sectionId: 'sec_ficha', required: false, gridColSpan: 4 },
  { id: 'derechohabiente', label: 'Derechohabiencia', type: 'text', sectionId: 'sec_ficha', required: false, gridColSpan: 4 },
  { id: 'causa_atencion', label: 'Causa de Atención Médica', type: 'text', sectionId: 'sec_ficha', required: false, gridColSpan: 4 },
  { id: 'familiar_responsable', label: 'Familiar Responsable', type: 'text', sectionId: 'sec_ficha', required: false, nomObligatory: true, gridColSpan: 6 },
  { id: 'familiar_telefono', label: 'Teléfono de Familiar Responsable', type: 'text', sectionId: 'sec_ficha', required: false, gridColSpan: 6 },
  { id: 'referido_unidad', label: 'Unidad de Referencia / Procedencia', type: 'text', sectionId: 'sec_ficha', required: false, gridColSpan: 12 },
  // Campos de Siniestro y Aseguradoras (Section01Identificacion)
  { id: 'n_siniestro', label: 'N° Siniestro', type: 'text', sectionId: 'sec_ficha', gridColSpan: 4 },
  { id: 'n_poliza', label: 'N° Póliza', type: 'text', sectionId: 'sec_ficha', gridColSpan: 4 },
  { id: 'n_reporte', label: 'N° Reporte', type: 'text', sectionId: 'sec_ficha', gridColSpan: 4 },
  { id: 'n_inciso', label: 'N° Inciso', type: 'text', sectionId: 'sec_ficha', gridColSpan: 4 },
  { id: 'fecha_ocurrido', label: 'Fecha ocurrido siniestro', type: 'date', sectionId: 'sec_ficha', gridColSpan: 4 },
  { id: 'cinematica', label: 'Cinemática de trauma', type: 'select', sectionId: 'sec_ficha', gridColSpan: 6 },
  { id: 'plan_tipo', label: 'Tipo plan de manejo', type: 'select', sectionId: 'sec_ficha', gridColSpan: 6 },
  { id: 'padecimiento_informe', label: 'Padecimiento actual (informe)', type: 'textarea', sectionId: 'sec_ficha', isMultiline: true, minRows: 3, gridColSpan: 12 },
  { id: 'causa_atencion_chubb', label: 'Causa de atención (Chubb)', type: 'select', sectionId: 'sec_ficha', gridColSpan: 4 },
  { id: 'tipo_padecimiento', label: 'Tipo de padecimiento', type: 'select', sectionId: 'sec_ficha', gridColSpan: 4 },
  { id: 'referido', label: 'Referido por otro médico', type: 'text', sectionId: 'sec_ficha', gridColSpan: 4 },
  { id: 'cie10', label: 'Código CIE-10', type: 'text', sectionId: 'sec_ficha', gridColSpan: 4 },
  { id: 'relacionado_otro', label: 'Relacionado con otro padecimiento', type: 'select', sectionId: 'sec_ficha', gridColSpan: 4 },
  { id: 'relacionado_otro_cual', label: 'Cuál padecimiento (si relaciona)', type: 'text', sectionId: 'sec_ficha', gridColSpan: 4 },
  { id: 'cpt', label: 'Código CPT-4', type: 'text', sectionId: 'sec_ficha', gridColSpan: 4 },
  { id: 'complicaciones', label: 'Complicaciones', type: 'text', sectionId: 'sec_ficha', gridColSpan: 4 },

  // 2. Motivo de Consulta (1 campo)
  { id: 'motivo', label: 'Motivo de Consulta', type: 'textarea', sectionId: 'sec_motivo', required: true, nomObligatory: true, isMultiline: true, minRows: 2, gridColSpan: 12 },

  // 3. Padecimiento Actual (1 campo)
  { id: 'padecimiento', label: 'Principio, Evolución y Estado Actual del Padecimiento', type: 'textarea', sectionId: 'sec_padecimiento', required: true, nomObligatory: true, isMultiline: true, minRows: 4, gridColSpan: 12 },

  // 4. Antecedentes Heredofamiliares (10 campos)
  { id: 'ahf_dm', label: 'Diabetes Mellitus', type: 'text', sectionId: 'sec_ahf', gridColSpan: 6 },
  { id: 'ahf_hta', label: 'Hipertensión Arterial', type: 'text', sectionId: 'sec_ahf', gridColSpan: 6 },
  { id: 'ahf_cardio', label: 'Cardiopatías', type: 'text', sectionId: 'sec_ahf', gridColSpan: 6 },
  { id: 'ahf_tiroides', label: 'Tiroidopatías', type: 'text', sectionId: 'sec_ahf', gridColSpan: 6 },
  { id: 'ahf_ca', label: 'Neoplasias / Cáncer', type: 'text', sectionId: 'sec_ahf', gridColSpan: 6 },
  { id: 'ahf_nefro', label: 'Nefropatías', type: 'text', sectionId: 'sec_ahf', gridColSpan: 6 },
  { id: 'ahf_mental', label: 'Enfermedades Mentales / Psiquiátricas', type: 'text', sectionId: 'sec_ahf', gridColSpan: 6 },
  { id: 'ahf_tb', label: 'Tuberculosis', type: 'text', sectionId: 'sec_ahf', gridColSpan: 6 },
  { id: 'ahf_asma', label: 'Asma / Alergias', type: 'text', sectionId: 'sec_ahf', gridColSpan: 6 },
  { id: 'ahf_otros', label: 'Otros Antecedentes Heredofamiliares', type: 'text', sectionId: 'sec_ahf', gridColSpan: 12 },

  // 5. Antecedentes Personales No Patológicos (12 campos)
  { id: 'apnp_higiene', label: 'Hábitos Higiénicos', type: 'text', sectionId: 'sec_apnp', gridColSpan: 4 },
  { id: 'apnp_alim', label: 'Alimentación (calidad y frecuencia)', type: 'text', sectionId: 'sec_apnp', gridColSpan: 4 },
  { id: 'apnp_bano', label: 'Baño', type: 'text', sectionId: 'sec_apnp', gridColSpan: 4 },
  { id: 'apnp_dientes', label: 'Aseo Dental', type: 'text', sectionId: 'sec_apnp', gridColSpan: 4 },
  { id: 'apnp_ropa', label: 'Cambio de Ropa', type: 'text', sectionId: 'sec_apnp', gridColSpan: 4 },
  { id: 'apnp_vivienda', label: 'Vivienda (materiales y servicios)', type: 'text', sectionId: 'sec_apnp', gridColSpan: 4 },
  { id: 'apnp_hab', label: 'Habitantes / Coexistencia', type: 'text', sectionId: 'sec_apnp', gridColSpan: 4 },
  { id: 'apnp_zona', label: 'Flora / Fauna / Zoonosis', type: 'text', sectionId: 'sec_apnp', gridColSpan: 4 },
  { id: 'apnp_tabaco', label: 'Tabaquismo', type: 'text', sectionId: 'sec_apnp', gridColSpan: 4 },
  { id: 'apnp_alcohol', label: 'Alcoholismo', type: 'text', sectionId: 'sec_apnp', gridColSpan: 4 },
  { id: 'apnp_drogas', label: 'Toxicomanías / Otras Sustancias', type: 'text', sectionId: 'sec_apnp', gridColSpan: 4 },
  { id: 'apnp_otros', label: 'Otros No Patológicos (inmunizaciones, actividad física)', type: 'text', sectionId: 'sec_apnp', gridColSpan: 12 },

  // 6. Antecedentes Personales Patológicos (12 campos)
  { id: 'app_cirugias', label: 'Quirúrgicos', type: 'text', sectionId: 'sec_app', gridColSpan: 6 },
  { id: 'app_hosp', label: 'Hospitalizaciones Previas', type: 'text', sectionId: 'sec_app', gridColSpan: 6 },
  { id: 'app_dm', label: 'Diabetes Mellitus', type: 'text', sectionId: 'sec_app', gridColSpan: 6 },
  { id: 'app_hta', label: 'Hipertensión Arterial', type: 'text', sectionId: 'sec_app', gridColSpan: 6 },
  { id: 'app_tiroides', label: 'Tiroidopatías', type: 'text', sectionId: 'sec_app', gridColSpan: 6 },
  { id: 'app_ca', label: 'Oncológicos', type: 'text', sectionId: 'sec_app', gridColSpan: 6 },
  { id: 'app_alergias', label: 'Alergias Medicamentosas / Ambientales', type: 'text', sectionId: 'sec_app', nomObligatory: true, gridColSpan: 6 },
  { id: 'app_trauma', label: 'Traumáticos', type: 'text', sectionId: 'sec_app', gridColSpan: 6 },
  { id: 'app_transf', label: 'Transfusionales', type: 'text', sectionId: 'sec_app', gridColSpan: 6 },
  { id: 'app_infec', label: 'Infecciosos / Exantemáticos', type: 'text', sectionId: 'sec_app', gridColSpan: 6 },
  { id: 'app_meds', label: 'Medicamentos Actuales', type: 'text', sectionId: 'sec_app', gridColSpan: 6 },
  { id: 'app_otros', label: 'Otros Antecedentes Patológicos', type: 'text', sectionId: 'sec_app', gridColSpan: 12 },

  // 7. Antecedentes Gineco-Obstétricos (17 campos)
  { id: 'go_menarca', label: 'Menarca', type: 'text', sectionId: 'sec_go', gridColSpan: 3 },
  { id: 'go_ciclos', label: 'Ritmo / Ciclos Menstruales', type: 'text', sectionId: 'sec_go', gridColSpan: 3 },
  { id: 'go_fum', label: 'Fecha de Última Menstruación (FUM)', type: 'date', sectionId: 'sec_go', gridColSpan: 3 },
  { id: 'go_ivsa', label: 'Inicio de Vida Sexual Activa (IVSA)', type: 'text', sectionId: 'sec_go', gridColSpan: 3 },
  { id: 'go_g', label: 'Gestas (G)', type: 'number', sectionId: 'sec_go', gridColSpan: 2 },
  { id: 'go_p', label: 'Partos (P)', type: 'number', sectionId: 'sec_go', gridColSpan: 2 },
  { id: 'go_c', label: 'Cesáreas (C)', type: 'number', sectionId: 'sec_go', gridColSpan: 2 },
  { id: 'go_a', label: 'Abortos (A)', type: 'number', sectionId: 'sec_go', gridColSpan: 2 },
  { id: 'go_ect', label: 'Ectópicos', type: 'number', sectionId: 'sec_go', gridColSpan: 2 },
  { id: 'go_parejas', label: 'Número de Parejas Sexuales', type: 'number', sectionId: 'sec_go', gridColSpan: 2 },
  { id: 'go_mac', label: 'Método Anticonceptivo Actual', type: 'text', sectionId: 'sec_go', gridColSpan: 4 },
  { id: 'go_meno', label: 'Menopausia / Climatérico', type: 'text', sectionId: 'sec_go', gridColSpan: 4 },
  { id: 'go_pap', label: 'Último Papanicolaou (fecha)', type: 'text', sectionId: 'sec_go', gridColSpan: 4 },
  { id: 'go_pap_res', label: 'Resultado Papanicolaou', type: 'text', sectionId: 'sec_go', gridColSpan: 4 },
  { id: 'go_emb', label: 'Embarazo Actual', type: 'text', sectionId: 'sec_go', gridColSpan: 4 },
  { id: 'go_fpp', label: 'Fecha Probable de Parto (FPP)', type: 'date', sectionId: 'sec_go', gridColSpan: 4 },
  { id: 'go_otros', label: 'Otros Gineco-Obstétricos (mamografía, lactancia)', type: 'text', sectionId: 'sec_go', gridColSpan: 12 },

  // 8. Interrogatorio por Aparatos y Sistemas (64 campos)
  // Digestivo (10)
  { id: 'dig_dolor', label: 'Digestivo - Dolor abdominal', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'dig_naus', label: 'Digestivo - Náuseas', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'dig_vom', label: 'Digestivo - Vómito', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'dig_diar', label: 'Digestivo - Diarrea', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'dig_estr', label: 'Digestivo - Estreñimiento', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'dig_agr', label: 'Digestivo - Pirosis / Agruras', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'dig_dist', label: 'Digestivo - Distensión / Meteorismo', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'dig_mel', label: 'Digestivo - Melena / Hematoquecia', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'dig_hem', label: 'Digestivo - Hematemesis', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'dig_det', label: 'Digestivo - Detalles / Observaciones', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 12 },
  // Respiratorio (7)
  { id: 'resp_tos', label: 'Respiratorio - Tos', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'resp_disn', label: 'Respiratorio - Disnea', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'resp_dolor', label: 'Respiratorio - Dolor torácico', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'resp_exp', label: 'Respiratorio - Expectoración', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'resp_hem', label: 'Respiratorio - Hemoptisis', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'resp_sib', label: 'Respiratorio - Sibilancias / Estridor', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'resp_det', label: 'Respiratorio - Detalles / Observaciones', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 12 },
  // Cardiovascular (7)
  { id: 'cv_palp', label: 'Cardiovascular - Palpitaciones', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'cv_dolor', label: 'Cardiovascular - Dolor precordial', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'cv_disn', label: 'Cardiovascular - Disnea de esfuerzo / Ortopnea', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'cv_edema', label: 'Cardiovascular - Edema vespertino', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'cv_sinc', label: 'Cardiovascular - Síncope / Lipotimia', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'cv_clau', label: 'Cardiovascular - Claudicación intermitente', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'cv_det', label: 'Cardiovascular - Detalles / Observaciones', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 12 },
  // Genitourinario (8)
  { id: 'gu_disu', label: 'Genitourinario - Disuria', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'gu_pola', label: 'Genitourinario - Polaquiuria / Nicturia', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'gu_hem', label: 'Genitourinario - Hematuria', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'gu_sec', label: 'Genitourinario - Secreción uretral / vaginal', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'gu_inc', label: 'Genitourinario - Incontinencia / Retención', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'gu_lumb', label: 'Genitourinario - Dolor lumbar / Cólico', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'gu_disp', label: 'Genitourinario - Dispareunia / Disfunción', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 6 },
  { id: 'gu_det', label: 'Genitourinario - Detalles / Observaciones', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 6 },
  // Sistema Nervioso (8)
  { id: 'sn_cef', label: 'Nervioso - Cefalea', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'sn_mar', label: 'Nervioso - Mareo / Vértigo', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'sn_ver', label: 'Nervioso - Alteraciones visuales / Auditivas', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'sn_conv', label: 'Nervioso - Convulsiones / Crisis', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'sn_par', label: 'Nervioso - Parestesias / Disestesias', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'sn_deb', label: 'Nervioso - Paresia / Debilidad focal', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'sn_vis', label: 'Nervioso - Marcha y equilibrio', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 6 },
  { id: 'sn_det', label: 'Nervioso - Detalles / Estado de conciencia', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 6 },
  // Músculo-esquelético (7)
  { id: 'me_mia', label: 'Musculoesquelético - Mialgias', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'me_art', label: 'Musculoesquelético - Artralgias / Artritis', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'me_rig', label: 'Musculoesquelético - Rigidez matutina', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'me_lim', label: 'Musculoesquelético - Limitación funcional', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'me_con', label: 'Musculoesquelético - Contracturas / Deformidades', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'me_dol', label: 'Musculoesquelético - Dolor óseo', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'me_det', label: 'Musculoesquelético - Detalles / Observaciones', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 12 },
  // Endocrino (6)
  { id: 'en_poliu', label: 'Endocrino - Poliuria', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'en_polid', label: 'Endocrino - Polidipsia', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'en_polif', label: 'Endocrino - Polifagia', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'en_peso', label: 'Endocrino - Variación ponderal de peso', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'en_temp', label: 'Endocrino - Intolerancia al frío / calor', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'en_det', label: 'Endocrino - Detalles / Galactorrea / Hirsutismo', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  // Piel y Anexos (6)
  { id: 'piel_pru', label: 'Piel - Prurito', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'piel_eru', label: 'Piel - Erupciones / Exantema', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'piel_ulc', label: 'Piel - Úlceras / Lesiones cutáneas', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'piel_col', label: 'Piel - Ictericia / Cianosis / Palidez', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'piel_cab', label: 'Piel - Caída de cabello / Alteraciones ungueales', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'piel_det', label: 'Piel - Detalles / Observaciones', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  // Hematológico (5)
  { id: 'hem_sang', label: 'Hematológico - Hemorragias espontáneas', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'hem_equ', label: 'Hematológico - Equimosis', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'hem_pet', label: 'Hematológico - Petequias', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 4 },
  { id: 'hem_ade', label: 'Hematológico - Adenopatías', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 6 },
  { id: 'hem_det', label: 'Hematológico - Detalles / Astenia / Fatiga', type: 'text', sectionId: 'sec_aparatos_sistemas', gridColSpan: 6 },
  // Subcampos de evolución y detalle por síntoma IPAS (110 campos)
  ...IPAS_SUBFIELDS,

  // 9. Somatometría y Signos Vitales (10 campos)
  { id: 'peso', label: 'Peso (kg)', type: 'number', sectionId: 'sec_somatometria', nomObligatory: true, unit: 'kg', gridColSpan: 3 },
  { id: 'talla', label: 'Talla (m)', type: 'number', sectionId: 'sec_somatometria', nomObligatory: true, unit: 'm', gridColSpan: 3 },
  { id: 'imc', label: 'Índice de Masa Corporal (IMC)', type: 'number', sectionId: 'sec_somatometria', unit: 'kg/m²', gridColSpan: 3 },
  { id: 'cintura', label: 'Circunferencia Abdominal / Cintura', type: 'number', sectionId: 'sec_somatometria', unit: 'cm', gridColSpan: 3 },
  { id: 'pa', label: 'Presión Arterial (PA)', type: 'text', sectionId: 'sec_somatometria', nomObligatory: true, unit: 'mmHg', placeholder: 'Sistólica / Diastólica', gridColSpan: 3 },
  { id: 'fc', label: 'Frecuencia Cardíaca (FC)', type: 'number', sectionId: 'sec_somatometria', nomObligatory: true, unit: 'lpm', gridColSpan: 3 },
  { id: 'fr', label: 'Frecuencia Respiratoria (FR)', type: 'number', sectionId: 'sec_somatometria', nomObligatory: true, unit: 'rpm', gridColSpan: 3 },
  { id: 'temp', label: 'Temperatura (°C)', type: 'number', sectionId: 'sec_somatometria', nomObligatory: true, unit: '°C', gridColSpan: 3 },
  { id: 'sato2', label: 'Saturación O2 (%)', type: 'number', sectionId: 'sec_somatometria', unit: '%', gridColSpan: 3 },
  { id: 'glucosa', label: 'Glucemia Capilar', type: 'number', sectionId: 'sec_somatometria', unit: 'mg/dL', gridColSpan: 3 },

  // 10. Exploración Física (10 campos)
  { id: 'habitus', label: 'Habitus Exterior', type: 'textarea', sectionId: 'sec_exploracion', nomObligatory: true, isMultiline: true, minRows: 2, gridColSpan: 12 },
  { id: 'ef_cabeza', label: 'Cabeza y Cuello', type: 'textarea', sectionId: 'sec_exploracion', nomObligatory: true, minRows: 2, gridColSpan: 6 },
  { id: 'ef_piel', label: 'Piel y Faneras', type: 'textarea', sectionId: 'sec_exploracion', minRows: 2, gridColSpan: 6 },
  { id: 'ef_torax', label: 'Tórax y Campos Pulmonares', type: 'textarea', sectionId: 'sec_exploracion', nomObligatory: true, minRows: 2, gridColSpan: 6 },
  { id: 'ef_cv', label: 'Área Precordial / Ruidos Cardíacos', type: 'textarea', sectionId: 'sec_exploracion', nomObligatory: true, minRows: 2, gridColSpan: 6 },
  { id: 'ef_abd', label: 'Abdomen', type: 'textarea', sectionId: 'sec_exploracion', nomObligatory: true, minRows: 2, gridColSpan: 6 },
  { id: 'ef_gen', label: 'Genitales', type: 'textarea', sectionId: 'sec_exploracion', minRows: 2, gridColSpan: 6 },
  { id: 'ef_ext', label: 'Extremidades y Pulsos Periféricos', type: 'textarea', sectionId: 'sec_exploracion', nomObligatory: true, minRows: 2, gridColSpan: 6 },
  { id: 'ef_columna', label: 'Columna Vertebral', type: 'textarea', sectionId: 'sec_exploracion', minRows: 2, gridColSpan: 6 },
  { id: 'ef_neuro', label: 'Estado Neurológico y Reflejos', type: 'textarea', sectionId: 'sec_exploracion', nomObligatory: true, minRows: 2, gridColSpan: 12 },

  // 11. Estudios de Laboratorio y Gabinete (1 campo)
  { id: 'estudios', label: 'Resultados de Estudios Previos y Actuales de Laboratorio / Gabinete', type: 'textarea', sectionId: 'sec_estudios', nomObligatory: true, isMultiline: true, minRows: 3, gridColSpan: 12 },

  // 12. Diagnóstico o Problemas Clínicos (1 campo)
  { id: 'dx', label: 'Diagnóstico(s) Principal y Secundarios (CIE-10)', type: 'textarea', sectionId: 'sec_dx', required: true, nomObligatory: true, isMultiline: true, minRows: 2, gridColSpan: 12 },

  // 13. Pronóstico (2 campos)
  { id: 'pronostico', label: 'Pronóstico para la Vida y la Función', type: 'text', sectionId: 'sec_pronostico', required: true, nomObligatory: true, gridColSpan: 6 },
  { id: 'pronostico_fund', label: 'Fundamentación del Pronóstico', type: 'text', sectionId: 'sec_pronostico', gridColSpan: 6 },

  // 14. Plan de Tratamiento e Indicaciones (1 campo)
  { id: 'plan', label: 'Plan de Tratamiento, Indicaciones y Metas Terapéuticas', type: 'textarea', sectionId: 'sec_plan', required: true, nomObligatory: true, isMultiline: true, minRows: 3, gridColSpan: 12 },

  // 15. Incapacidad y Rehabilitación (4 campos)
  { id: 'incapacidad_tipo', label: 'Tipo de Incapacidad', type: 'select', sectionId: 'sec_incapacidad', options: ['Sin incapacidad', 'Temporal', 'Permanente parcial', 'Permanente total'], gridColSpan: 3 },
  { id: 'incapacidad_inicio', label: 'Fecha de Inicio de Incapacidad', type: 'date', sectionId: 'sec_incapacidad', gridColSpan: 3 },
  { id: 'incapacidad_termino', label: 'Fecha de Término de Incapacidad', type: 'date', sectionId: 'sec_incapacidad', gridColSpan: 3 },
  { id: 'terapias_inicio', label: 'Fecha de Inicio de Terapias / Rehabilitación', type: 'date', sectionId: 'sec_incapacidad', gridColSpan: 3 },

  // 16. Datos del Médico Tratante y Firma (10 campos)
  { id: 'med_firmante_id', label: 'Identificador del Médico', type: 'text', sectionId: 'sec_firma', gridColSpan: 4 },
  { id: 'med_nombre', label: 'Nombre Completo del Médico Tratante', type: 'text', sectionId: 'sec_firma', required: true, nomObligatory: true, gridColSpan: 4 },
  { id: 'med_cedula', label: 'Cédula Profesional', type: 'text', sectionId: 'sec_firma', required: true, nomObligatory: true, gridColSpan: 4 },
  { id: 'med_universidad', label: 'Institución / Universidad de Egreso', type: 'text', sectionId: 'sec_firma', gridColSpan: 6 },
  { id: 'med_caracter', label: 'Carácter / Especialidad Médica', type: 'text', sectionId: 'sec_firma', required: true, nomObligatory: true, gridColSpan: 6 },
  { id: 'med_fecha', label: 'Fecha y Hora de Firma', type: 'datetime', sectionId: 'sec_firma', required: true, nomObligatory: true, gridColSpan: 4 },
  { id: 'med_estab', label: 'Establecimiento de Atención Médica', type: 'text', sectionId: 'sec_firma', nomObligatory: true, gridColSpan: 4 },
  { id: 'med_clues', label: 'Clave CLUES del Establecimiento', type: 'text', sectionId: 'sec_firma', gridColSpan: 4 },
  { id: 'med_dom', label: 'Domicilio del Establecimiento', type: 'text', sectionId: 'sec_firma', nomObligatory: true, gridColSpan: 4 },
  { id: 'med_firma', label: 'Firma Autógrafa / Electrónica', type: 'text', sectionId: 'sec_firma', required: true, nomObligatory: true, gridColSpan: 6 },
  { id: 'med_sello', label: 'Sello Institucional / QR de Verificación', type: 'text', sectionId: 'sec_firma', gridColSpan: 6 },
];

export const HISTORIA_CLINICA_MASTER_SCHEMA: MasterSchema = {
  id: 'historia_clinica',
  version: 1,
  name: 'Historia Clínica General de Adultos',
  description: 'Expediente clínico general completo de adultos',
  nomStandard: 'BOTH',
  sections: HC_SECTIONS,
  fields: HC_FIELDS,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  locked: true,
};

// ============================================================================
// 2. NOTA DE EVOLUCIÓN (SOAP NOM-004)
// ============================================================================

export const NOTA_EVOLUCION_MASTER_SCHEMA: MasterSchema = {
  id: 'nota_evolucion',
  version: 1,
  name: 'Nota de Evolución Médica',
  description: 'Nota médica de seguimiento diario o ambulatorio',
  nomStandard: 'NOM-004',
  sections: [
    { id: 'sec_vitals', title: 'Signos Vitales y Somatometría', order: 1, locked: true },
    { id: 'sec_soap', title: 'Evolución Clínica (SOAP)', order: 2, locked: true },
    { id: 'sec_firma', title: 'Datos del Médico y Firma', order: 3, locked: true },
  ],
  fields: [
    { id: 'pa', label: 'Presión Arterial', type: 'text', sectionId: 'sec_vitals', nomObligatory: true, unit: 'mmHg', placeholder: 'Sistólica / Diastólica', gridColSpan: 2 },
    { id: 'fc', label: 'Frecuencia Cardíaca', type: 'number', sectionId: 'sec_vitals', nomObligatory: true, unit: 'lpm', gridColSpan: 2 },
    { id: 'fr', label: 'Frecuencia Respiratoria', type: 'number', sectionId: 'sec_vitals', nomObligatory: true, unit: 'rpm', gridColSpan: 2 },
    { id: 'temp', label: 'Temperatura', type: 'number', sectionId: 'sec_vitals', nomObligatory: true, unit: '°C', gridColSpan: 2 },
    { id: 'peso', label: 'Peso', type: 'number', sectionId: 'sec_vitals', unit: 'kg', gridColSpan: 2 },
    { id: 'sato2', label: 'Saturación O2', type: 'number', sectionId: 'sec_vitals', unit: '%', gridColSpan: 2 },
    { id: 'subjetivo', label: 'Evolución y actualización del cuadro clínico (Subjetivo)', type: 'textarea', sectionId: 'sec_soap', required: true, nomObligatory: true, isMultiline: true, minRows: 3, gridColSpan: 12 },
    { id: 'objetivo', label: 'Resultados de estudios de laboratorio, gabinete y exploración (Objetivo)', type: 'textarea', sectionId: 'sec_soap', nomObligatory: true, isMultiline: true, minRows: 3, gridColSpan: 12 },
    { id: 'analisis', label: 'Diagnósticos o problemas clínicos activos (Análisis)', type: 'textarea', sectionId: 'sec_soap', required: true, nomObligatory: true, isMultiline: true, minRows: 2, gridColSpan: 12 },
    { id: 'plan', label: 'Tratamiento, medicamentos e indicaciones médicas (Plan)', type: 'textarea', sectionId: 'sec_soap', required: true, nomObligatory: true, isMultiline: true, minRows: 3, gridColSpan: 12 },
    { id: 'pronostico', label: 'Pronóstico', type: 'text', sectionId: 'sec_soap', nomObligatory: true, gridColSpan: 12 },
    { id: 'med_nombre', label: 'Nombre del Médico', type: 'text', sectionId: 'sec_firma', required: true, nomObligatory: true, gridColSpan: 4 },
    { id: 'med_cedula', label: 'Cédula Profesional', type: 'text', sectionId: 'sec_firma', required: true, nomObligatory: true, gridColSpan: 4 },
    { id: 'med_especialidad', label: 'Especialidad', type: 'text', sectionId: 'sec_firma', gridColSpan: 4 },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  locked: true,
};

// ============================================================================
// 3. SOLICITUD DE INTERCONSULTA
// ============================================================================

export const SOL_INTERCONSULTA_MASTER_SCHEMA: MasterSchema = {
  id: 'sol_interconsulta',
  version: 1,
  name: 'Solicitud de Interconsulta Médica',
  description: 'Solicitud formal de valoración por especialidad',
  nomStandard: 'NOM-004',
  sections: [
    { id: 'sec_interconsulta', title: 'Datos de la Interconsulta', order: 1, locked: true },
    { id: 'sec_firma', title: 'Médico Solicitante', order: 2, locked: true },
  ],
  fields: [
    { id: 'servicioSolicitante', label: 'Servicio Solicitante', type: 'text', sectionId: 'sec_interconsulta', required: true, nomObligatory: true, gridColSpan: 6 },
    { id: 'servicioConsultado', label: 'Especialidad / Servicio Consultado', type: 'text', sectionId: 'sec_interconsulta', required: true, nomObligatory: true, gridColSpan: 6 },
    { id: 'criterioUrgencia', label: 'Criterio de Urgencia', type: 'select', sectionId: 'sec_interconsulta', options: ['Ordinaria', 'Urgente', 'Inmediata'], gridColSpan: 4 },
    { id: 'diagnosticoPresuntivo', label: 'Diagnóstico Presuntivo', type: 'text', sectionId: 'sec_interconsulta', required: true, nomObligatory: true, gridColSpan: 8 },
    { id: 'motivoInterconsulta', label: 'Motivo Específico de la Interconsulta', type: 'textarea', sectionId: 'sec_interconsulta', required: true, nomObligatory: true, isMultiline: true, minRows: 3, gridColSpan: 12 },
    { id: 'resumenClinico', label: 'Resumen Clínico Relevante', type: 'textarea', sectionId: 'sec_interconsulta', nomObligatory: true, isMultiline: true, minRows: 4, gridColSpan: 12 },
    { id: 'med_nombre', label: 'Médico Solicitante', type: 'text', sectionId: 'sec_firma', required: true, nomObligatory: true, gridColSpan: 6 },
    { id: 'med_cedula', label: 'Cédula Profesional', type: 'text', sectionId: 'sec_firma', required: true, nomObligatory: true, gridColSpan: 6 },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  locked: true,
};

// ============================================================================
// 4. SOLICITUD DE LABORATORIO
// ============================================================================

export const SOL_LAB_MASTER_SCHEMA: MasterSchema = {
  id: 'sol_lab',
  version: 1,
  name: 'Solicitud de Exámenes de Laboratorio',
  description: 'Orden de análisis clínicos de laboratorio',
  nomStandard: 'NOM-004',
  sections: [
    { id: 'sec_solicitud', title: 'Exámenes Solicitados', order: 1, locked: true },
    { id: 'sec_firma', title: 'Médico Solicitante', order: 2, locked: true },
  ],
  fields: [
    { id: 'estudiosSolicitados', label: 'Estudios Solicitados', type: 'textarea', sectionId: 'sec_solicitud', required: true, isMultiline: true, minRows: 4, gridColSpan: 12 },
    { id: 'diagnosticoPresuntivo', label: 'Diagnóstico de Envío / Presuntivo', type: 'text', sectionId: 'sec_solicitud', gridColSpan: 8 },
    { id: 'urgente', label: 'Prioridad Urgente', type: 'checkbox', sectionId: 'sec_solicitud', gridColSpan: 4 },
    { id: 'observaciones', label: 'Instrucciones Especiales / Ayuno', type: 'textarea', sectionId: 'sec_solicitud', gridColSpan: 12 },
    { id: 'med_nombre', label: 'Médico Solicitante', type: 'text', sectionId: 'sec_firma', required: true, gridColSpan: 6 },
    { id: 'med_cedula', label: 'Cédula Profesional', type: 'text', sectionId: 'sec_firma', required: true, gridColSpan: 6 },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  locked: true,
};

// ============================================================================
// 5. SOLICITUD DE IMAGENOLOGÍA
// ============================================================================

export const SOL_IMAGEN_MASTER_SCHEMA: MasterSchema = {
  id: 'sol_imagen',
  version: 1,
  name: 'Solicitud de Imagenología y Gabinete',
  description: 'Orden de estudios de rayos X, ultrasonido, tomografía o resonancia',
  nomStandard: 'NOM-004',
  sections: [
    { id: 'sec_solicitud', title: 'Estudio de Imagenología', order: 1, locked: true },
    { id: 'sec_firma', title: 'Médico Solicitante', order: 2, locked: true },
  ],
  fields: [
    { id: 'modalidad', label: 'Modalidad (Rx, USG, TAC, RM)', type: 'select', sectionId: 'sec_solicitud', required: true, options: ['Rayos X', 'Ultrasonido', 'Tomografía Computada (TAC)', 'Resonancia Magnética (RM)', 'Fluoroscopía', 'Mastografía'], gridColSpan: 6 },
    { id: 'regionEstudio', label: 'Región Anatómica', type: 'text', sectionId: 'sec_solicitud', required: true, gridColSpan: 6 },
    { id: 'proyecciones', label: 'Proyecciones Requeridas', type: 'text', sectionId: 'sec_solicitud', gridColSpan: 6 },
    { id: 'urgente', label: 'Urgente', type: 'checkbox', sectionId: 'sec_solicitud', gridColSpan: 6 },
    { id: 'sospechaDiagnostica', label: 'Sospecha Diagnóstica / Datos Clínicos', type: 'textarea', sectionId: 'sec_solicitud', required: true, isMultiline: true, minRows: 3, gridColSpan: 12 },
    { id: 'med_nombre', label: 'Médico Solicitante', type: 'text', sectionId: 'sec_firma', required: true, gridColSpan: 6 },
    { id: 'med_cedula', label: 'Cédula Profesional', type: 'text', sectionId: 'sec_firma', required: true, gridColSpan: 6 },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  locked: true,
};

// ============================================================================
// 6. RECETA MÉDICA
// ============================================================================

export const NOTA_RECETA_MASTER_SCHEMA: MasterSchema = {
  id: 'nota_receta',
  version: 1,
  name: 'Receta Médica Oficial',
  description: 'Prescripción médica conforme al Art. 64 Reglamento de Insumos para la Salud',
  nomStandard: 'BOTH',
  sections: [
    { id: 'sec_prescripcion', title: 'Prescripción Médica', order: 1, locked: true },
    { id: 'sec_indicaciones', title: 'Indicaciones Generales', order: 2, locked: true },
    { id: 'sec_firma', title: 'Médico Prescriptor', order: 3, locked: true },
  ],
  fields: [
    { id: 'alergias', label: 'Alergias Medicamentosas', type: 'text', sectionId: 'sec_prescripcion', nomObligatory: true, gridColSpan: 12 },
    { id: 'diagnostico', label: 'Diagnóstico', type: 'text', sectionId: 'sec_prescripcion', required: true, nomObligatory: true, gridColSpan: 12 },
    { id: 'items', label: 'Medicamentos Prescritos', type: 'textarea', sectionId: 'sec_prescripcion', required: true, nomObligatory: true, isMultiline: true, minRows: 6, gridColSpan: 12 },
    { id: 'indicacionesGenerales', label: 'Indicaciones Generales y Cuidados', type: 'textarea', sectionId: 'sec_indicaciones', isMultiline: true, minRows: 3, gridColSpan: 12 },
    { id: 'med_nombre', label: 'Médico Prescriptor', type: 'text', sectionId: 'sec_firma', required: true, nomObligatory: true, gridColSpan: 4 },
    { id: 'med_cedula', label: 'Cédula Profesional', type: 'text', sectionId: 'sec_firma', required: true, nomObligatory: true, gridColSpan: 4 },
    { id: 'med_institucion', label: 'Institución / Universidad', type: 'text', sectionId: 'sec_firma', gridColSpan: 4 },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  locked: true,
};

// ============================================================================
// 7. NOTA DE RESUMEN CLÍNICO
// ============================================================================

export const NOTA_RESUMEN_MASTER_SCHEMA: MasterSchema = {
  id: 'nota_resumen',
  version: 1,
  name: 'Resumen Clínico / Epicrisis',
  description: 'Resumen clínico del episodio de atención',
  nomStandard: 'NOM-004',
  sections: [
    { id: 'sec_resumen', title: 'Resumen de Atención', order: 1, locked: true },
    { id: 'sec_firma', title: 'Médico Responsable', order: 2, locked: true },
  ],
  fields: [
    { id: 'motivoIngreso', label: 'Motivo de Ingreso / Atención', type: 'textarea', sectionId: 'sec_resumen', required: true, nomObligatory: true, minRows: 2, gridColSpan: 12 },
    { id: 'padecimientoActual', label: 'Padecimiento Actual Sintetizado', type: 'textarea', sectionId: 'sec_resumen', required: true, nomObligatory: true, minRows: 3, gridColSpan: 12 },
    { id: 'resumenEvolucion', label: 'Resumen de la Evolución Hospitalaria', type: 'textarea', sectionId: 'sec_resumen', required: true, nomObligatory: true, minRows: 4, gridColSpan: 12 },
    { id: 'estudiosRealizados', label: 'Estudios de Laboratorio y Gabinete Realizados', type: 'textarea', sectionId: 'sec_resumen', nomObligatory: true, minRows: 3, gridColSpan: 12 },
    { id: 'diagnosticoIngreso', label: 'Diagnóstico de Ingreso', type: 'text', sectionId: 'sec_resumen', required: true, nomObligatory: true, gridColSpan: 6 },
    { id: 'diagnosticoEgreso', label: 'Diagnóstico de Egreso / Final', type: 'text', sectionId: 'sec_resumen', required: true, nomObligatory: true, gridColSpan: 6 },
    { id: 'planAlta', label: 'Tratamiento e Indicaciones al Alta', type: 'textarea', sectionId: 'sec_resumen', nomObligatory: true, minRows: 3, gridColSpan: 12 },
    { id: 'recomendaciones', label: 'Recomendaciones y Datos de Alarma', type: 'textarea', sectionId: 'sec_resumen', minRows: 2, gridColSpan: 12 },
    { id: 'med_nombre', label: 'Médico Responsable', type: 'text', sectionId: 'sec_firma', required: true, nomObligatory: true, gridColSpan: 6 },
    { id: 'med_cedula', label: 'Cédula Profesional', type: 'text', sectionId: 'sec_firma', required: true, nomObligatory: true, gridColSpan: 6 },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  locked: true,
};

// ============================================================================
// 8. CARTA DE CONSENTIMIENTO INFORMADO
// ============================================================================

export const SOL_CONSENTIMIENTO_MASTER_SCHEMA: MasterSchema = {
  id: 'sol_consentimiento',
  version: 1,
  name: 'Consentimiento Informado',
  description: 'Documento de consentimiento informado',
  nomStandard: 'NOM-004',
  sections: [
    { id: 'sec_procedimiento', title: 'Acto Médico y Riesgos', order: 1, locked: true },
    { id: 'sec_testigos', title: 'Declaración y Testigos', order: 2, locked: true },
    { id: 'sec_firma', title: 'Firmantes', order: 3, locked: true },
  ],
  fields: [
    { id: 'procedimiento', label: 'Procedimiento o Intervención Quirúrgica Propuesta', type: 'text', sectionId: 'sec_procedimiento', required: true, nomObligatory: true, gridColSpan: 12 },
    { id: 'diagnostico', label: 'Diagnóstico que Justifica el Procedimiento', type: 'text', sectionId: 'sec_procedimiento', required: true, nomObligatory: true, gridColSpan: 12 },
    { id: 'beneficios', label: 'Beneficios Esperados', type: 'textarea', sectionId: 'sec_procedimiento', required: true, nomObligatory: true, minRows: 2, gridColSpan: 12 },
    { id: 'riesgos', label: 'Riesgos Frecuentes, Graves y Complicaciones Posibles', type: 'textarea', sectionId: 'sec_procedimiento', required: true, nomObligatory: true, minRows: 3, gridColSpan: 12 },
    { id: 'alternativas', label: 'Alternativas de Tratamiento Disponibles', type: 'textarea', sectionId: 'sec_procedimiento', nomObligatory: true, minRows: 2, gridColSpan: 12 },
    { id: 'nombreTestigo1', label: 'Nombre Testigo 1', type: 'text', sectionId: 'sec_testigos', required: true, nomObligatory: true, gridColSpan: 6 },
    { id: 'nombreTestigo2', label: 'Nombre Testigo 2', type: 'text', sectionId: 'sec_testigos', required: true, nomObligatory: true, gridColSpan: 6 },
    { id: 'firmaPaciente', label: 'Firma del Paciente o Representante Legal', type: 'text', sectionId: 'sec_firma', required: true, nomObligatory: true, gridColSpan: 6 },
    { id: 'med_nombre', label: 'Médico Informante', type: 'text', sectionId: 'sec_firma', required: true, nomObligatory: true, gridColSpan: 3 },
    { id: 'med_cedula', label: 'Cédula Profesional', type: 'text', sectionId: 'sec_firma', required: true, nomObligatory: true, gridColSpan: 3 },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  locked: true,
};

// ============================================================================
// 9. HISTORIA CLÍNICA PEDIÁTRICA
// ============================================================================

const HC_PED_SPECIFIC_FIELDS: MasterSchemaField[] = [
  // 1b. Tutor o Responsable Legal (6 campos)
  { id: 'tutor_nombre', label: 'Nombre del Padre, Madre o Tutor', type: 'text', sectionId: 'sec_tutor', required: true, nomObligatory: true, gridColSpan: 4 },
  { id: 'tutor_parentesco', label: 'Parentesco', type: 'text', sectionId: 'sec_tutor', required: true, nomObligatory: true, gridColSpan: 4 },
  { id: 'tutor_edad', label: 'Edad del Tutor', type: 'text', sectionId: 'sec_tutor', gridColSpan: 4 },
  { id: 'tutor_ocupacion', label: 'Ocupación del Tutor', type: 'text', sectionId: 'sec_tutor', gridColSpan: 4 },
  { id: 'tutor_escolaridad', label: 'Escolaridad del Tutor', type: 'text', sectionId: 'sec_tutor', gridColSpan: 4 },
  { id: 'tutor_tel', label: 'Teléfono del Tutor', type: 'text', sectionId: 'sec_tutor', required: true, gridColSpan: 4 },
  // 4. Antecedentes Perinatales (7 campos)
  { id: 'ped_gesta', label: 'Gesta / Para / Abortos / Cesáreas', type: 'text', sectionId: 'sec_perinatal', gridColSpan: 4 },
  { id: 'ped_cpn', label: 'Control Prenatal', type: 'select', sectionId: 'sec_perinatal', options: ['Adecuado', 'Inadecuado', 'Ninguno', 'Desconocido'], gridColSpan: 4 },
  { id: 'ped_eg_sem', label: 'Edad Gestacional al Nacer (sem)', type: 'text', sectionId: 'sec_perinatal', gridColSpan: 4 },
  { id: 'ped_parto', label: 'Tipo de Parto', type: 'select', sectionId: 'sec_perinatal', options: ['Vaginal', 'Cesárea', 'Instrumentado', 'Desconocido'], gridColSpan: 4 },
  { id: 'ped_peso_nacer', label: 'Peso al Nacer (g)', type: 'text', sectionId: 'sec_perinatal', gridColSpan: 4 },
  { id: 'ped_apgar', label: 'APGAR (1 y 5 min)', type: 'text', sectionId: 'sec_perinatal', gridColSpan: 4 },
  { id: 'ped_perinatal_comp', label: 'Complicaciones Perinatales / UCIN', type: 'text', sectionId: 'sec_perinatal', gridColSpan: 12 },
  // 5. Alimentación y Desarrollo (5 campos)
  { id: 'ped_alimentacion', label: 'Alimentación Actual', type: 'text', sectionId: 'sec_desarrollo', gridColSpan: 6 },
  { id: 'ped_ablactacion', label: 'Destete / Ablactación', type: 'text', sectionId: 'sec_desarrollo', gridColSpan: 6 },
  { id: 'ped_desarrollo', label: 'Desarrollo Psicomotor (Hitos)', type: 'textarea', sectionId: 'sec_desarrollo', minRows: 2, gridColSpan: 12 },
  { id: 'ped_escuela', label: 'Escolaridad / Guardería', type: 'text', sectionId: 'sec_desarrollo', gridColSpan: 6 },
  { id: 'ped_sueno', label: 'Sueño / Conducta', type: 'text', sectionId: 'sec_desarrollo', gridColSpan: 6 },
  // 6. Vacunación (1 campo)
  { id: 'ped_vacunas', label: 'Esquema de Vacunación', type: 'textarea', sectionId: 'sec_desarrollo', minRows: 2, gridColSpan: 12 },
  // 9. Somatometría / Percentiles Pediátricos (2 campos)
  { id: 'ped_pc', label: 'Perímetro Cefálico (cm)', type: 'text', sectionId: 'sec_somatometria', unit: 'cm', gridColSpan: 3 },
  { id: 'ped_percentiles', label: 'Percentil Peso / Talla / PC', type: 'text', sectionId: 'sec_somatometria', gridColSpan: 6 },
  // Aliases heredados
  { id: 'motivoConsulta', label: 'Motivo de Consulta', type: 'textarea', sectionId: 'sec_motivo', gridColSpan: 12 },
  { id: 'padecimientoActual', label: 'Padecimiento Actual', type: 'textarea', sectionId: 'sec_padecimiento', gridColSpan: 12 },
  { id: 'exploracionFisica', label: 'Exploración Física Pediátrica', type: 'textarea', sectionId: 'sec_exploracion', gridColSpan: 12 },
  { id: 'diagnostico', label: 'Diagnóstico(s)', type: 'textarea', sectionId: 'sec_dx', gridColSpan: 12 },
  { id: 'tratamientoPlan', label: 'Plan de Manejo y Medicamentos Pediátricos', type: 'textarea', sectionId: 'sec_dx', gridColSpan: 12 },
];

function mergeFieldsById(base: MasterSchemaField[], extra: MasterSchemaField[]): MasterSchemaField[] {
  const map = new Map<string, MasterSchemaField>();
  for (const f of base) map.set(f.id, f);
  for (const f of extra) map.set(f.id, f);
  return Array.from(map.values());
}

export const HC_PED_MASTER_SCHEMA: MasterSchema = {
  id: 'hc_ped',
  version: 1,
  name: 'Historia Clínica Pediátrica',
  description: 'Historia clínica pediátrica completa',
  nomStandard: 'BOTH',
  sections: [
    { id: 'sec_ficha', title: '1. Ficha de Identificación del Menor', order: 1, locked: true },
    { id: 'sec_tutor', title: '1b. Tutor o Responsable Legal', order: 2, locked: true },
    { id: 'sec_motivo', title: '2. Motivo de Consulta', order: 3, locked: true },
    { id: 'sec_padecimiento', title: '3. Padecimiento Actual', order: 4, locked: true },
    { id: 'sec_perinatal', title: '4. Antecedentes Perinatales', order: 5, locked: true },
    { id: 'sec_desarrollo', title: '5. Crecimiento, Desarrollo y Vacunación', order: 6, locked: true },
    { id: 'sec_ahf', title: '6. Antecedentes Heredofamiliares', order: 7, locked: true },
    { id: 'sec_app', title: '7. Antecedentes Patológicos', order: 8, locked: true },
    { id: 'sec_somatometria', title: '8. Signos Vitales Pediátricos', order: 9, locked: true },
    { id: 'sec_exploracion', title: '9. Exploración Física Pediátrica', order: 10, locked: true },
    { id: 'sec_dx', title: '10. Diagnóstico y Plan', order: 11, locked: true },
    { id: 'sec_firma', title: '11. Pediatra Tratante', order: 12, locked: true },
  ],
  fields: mergeFieldsById(HC_FIELDS, HC_PED_SPECIFIC_FIELDS),
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  locked: true,
};

// ============================================================================
// 10. HISTORIA CLÍNICA RECIÉN NACIDO
// ============================================================================

const HC_RN_SPECIFIC_FIELDS: MasterSchemaField[] = [
  // 1b. Datos de la Madre (7 campos)
  { id: 'rn_madre_nombre', label: 'Nombre de la Madre', type: 'text', sectionId: 'sec_madre', required: true, nomObligatory: true, gridColSpan: 6 },
  { id: 'rn_madre_edad', label: 'Edad Materna', type: 'text', sectionId: 'sec_madre', gridColSpan: 2 },
  { id: 'rn_gesta', label: 'Gesta / Para / Abortos / Cesáreas', type: 'text', sectionId: 'sec_madre', gridColSpan: 4 },
  { id: 'rn_madre_grupo', label: 'Grupo y Rh Materno', type: 'text', sectionId: 'sec_madre', gridColSpan: 4 },
  { id: 'rn_cpn', label: 'Control Prenatal', type: 'select', sectionId: 'sec_madre', options: ['Adecuado', 'Inadecuado', 'Ninguno'], gridColSpan: 4 },
  { id: 'rn_madre_pat', label: 'Patologías Maternas', type: 'text', sectionId: 'sec_madre', gridColSpan: 4 },
  { id: 'rn_madre_meds', label: 'Medicamentos / Exposiciones en el Embarazo', type: 'text', sectionId: 'sec_madre', gridColSpan: 12 },
  // 2. Datos del Parto y Nacimiento (10 campos)
  { id: 'rn_fecha_nac', label: 'Fecha y Hora de Nacimiento', type: 'datetime', sectionId: 'sec_nacimiento', required: true, nomObligatory: true, gridColSpan: 4 },
  { id: 'rn_lugar', label: 'Lugar del Nacimiento', type: 'text', sectionId: 'sec_nacimiento', gridColSpan: 4 },
  { id: 'rn_parto', label: 'Tipo de Parto', type: 'select', sectionId: 'sec_nacimiento', options: ['Vaginal eutócico', 'Vaginal distócico', 'Cesárea', 'Fórceps / vacuum'], gridColSpan: 4 },
  { id: 'rn_presentacion', label: 'Presentación', type: 'text', sectionId: 'sec_nacimiento', gridColSpan: 4 },
  { id: 'rn_la', label: 'Líquido Amniótico', type: 'text', sectionId: 'sec_nacimiento', gridColSpan: 4 },
  { id: 'rn_eg', label: 'Edad Gestacional (sem + días)', type: 'text', sectionId: 'sec_nacimiento', nomObligatory: true, gridColSpan: 4 },
  { id: 'rn_peso', label: 'Peso al Nacer (g)', type: 'text', sectionId: 'sec_nacimiento', nomObligatory: true, unit: 'g', gridColSpan: 4 },
  { id: 'rn_talla', label: 'Longitud al Nacer (cm)', type: 'text', sectionId: 'sec_nacimiento', nomObligatory: true, unit: 'cm', gridColSpan: 4 },
  { id: 'rn_pc', label: 'Perímetro Cefálico al Nacer (cm)', type: 'text', sectionId: 'sec_nacimiento', unit: 'cm', gridColSpan: 4 },
  { id: 'rn_clasif', label: 'Clasificación Peso/EG', type: 'select', sectionId: 'sec_nacimiento', options: ['Adecuado para EG (AEG)', 'Pequeño para EG (PEG)', 'Grande para EG (GEG)', 'Prematuro', 'Postérmino'], gridColSpan: 12 },
  // 3. Valoración Inmediata del RN (7 campos)
  { id: 'rn_apgar1', label: 'APGAR 1 min', type: 'text', sectionId: 'sec_valoracion', nomObligatory: true, gridColSpan: 4 },
  { id: 'rn_apgar5', label: 'APGAR 5 min', type: 'text', sectionId: 'sec_valoracion', nomObligatory: true, gridColSpan: 4 },
  { id: 'rn_apgar10', label: 'APGAR 10 min', type: 'text', sectionId: 'sec_valoracion', gridColSpan: 4 },
  { id: 'rn_silverman', label: 'Silverman-Andersen', type: 'text', sectionId: 'sec_valoracion', nomObligatory: true, gridColSpan: 4 },
  { id: 'rn_reanim', label: 'Reanimación', type: 'select', sectionId: 'sec_valoracion', options: ['No', 'Estímulos', 'VPP', 'Intubación', 'Masaje / fármacos'], gridColSpan: 4 },
  { id: 'rn_metodo_eg', label: 'Método EG Clínica', type: 'select', sectionId: 'sec_valoracion', options: ['Capurro', 'Ballard', 'USG obstétrico', 'FUM'], gridColSpan: 4 },
  { id: 'rn_reanim_obs', label: 'Observaciones de la Reanimación / Transición', type: 'textarea', sectionId: 'sec_valoracion', minRows: 1, gridColSpan: 12 },
  // 4. Tamizajes y Profilaxis (7 campos)
  { id: 'rn_vitk', label: 'Vitamina K', type: 'select', sectionId: 'sec_profilaxis', options: ['Aplicada', 'No', 'Pendiente'], nomObligatory: true, gridColSpan: 4 },
  { id: 'rn_oftal', label: 'Profilaxis Oftálmica', type: 'select', sectionId: 'sec_profilaxis', options: ['Aplicada', 'No'], nomObligatory: true, gridColSpan: 4 },
  { id: 'rn_vacunas_nac', label: 'BCG / Hep B', type: 'text', sectionId: 'sec_profilaxis', gridColSpan: 4 },
  { id: 'rn_tamiz_met', label: 'Tamiz Metabólico', type: 'select', sectionId: 'sec_profilaxis', options: ['Tomado', 'Pendiente', 'Resultado normal', 'Anormal / seguimiento'], gridColSpan: 4 },
  { id: 'rn_tamiz_aud', label: 'Tamiz Auditivo', type: 'select', sectionId: 'sec_profilaxis', options: ['Pasa', 'No pasa / retest', 'Pendiente'], gridColSpan: 4 },
  { id: 'rn_tamiz_card', label: 'Tamiz Cardiaco (SpO2)', type: 'select', sectionId: 'sec_profilaxis', options: ['Normal', 'Sospechoso', 'Pendiente'], gridColSpan: 4 },
  { id: 'rn_tamiz_obs', label: 'Resultados / Observaciones de Tamiz', type: 'textarea', sectionId: 'sec_profilaxis', minRows: 1, gridColSpan: 12 },
  // 5. Alimentación y Cuidados del RN (3 campos)
  { id: 'rn_lactancia', label: 'Lactancia / Alimentación', type: 'select', sectionId: 'sec_profilaxis', options: ['Seno materno exclusivo', 'Mixta', 'Fórmula', 'Ayuno / NP'], gridColSpan: 6 },
  { id: 'rn_orina_mec', label: 'Primera Micción / Meconio', type: 'text', sectionId: 'sec_profilaxis', gridColSpan: 6 },
  { id: 'rn_cuidados', label: 'Cuidados / Alojamiento Conjunto / Incubadora', type: 'textarea', sectionId: 'sec_profilaxis', minRows: 1, gridColSpan: 12 },
  // 7. Exploración Física Neonatal (2 campos exclusivos)
  { id: 'rn_pc_act', label: 'PC Actual (cm)', type: 'text', sectionId: 'sec_exploracion', unit: 'cm', gridColSpan: 3 },
  { id: 'rn_ictericia', label: 'Coloración / Ictericia', type: 'text', sectionId: 'sec_exploracion', gridColSpan: 3 },
  // Aliases heredados
  { id: 'exploracionFisica', label: 'Exploración Física Neonatal Detallada', type: 'textarea', sectionId: 'sec_exploracion', gridColSpan: 12 },
  { id: 'diagnostico', label: 'Diagnósticos Neonatales', type: 'textarea', sectionId: 'sec_dx', gridColSpan: 12 },
  { id: 'tratamientoPlan', label: 'Plan de Manejo y Alimentación', type: 'textarea', sectionId: 'sec_dx', gridColSpan: 12 },
];

export const HC_RN_MASTER_SCHEMA: MasterSchema = {
  id: 'hc_rn',
  version: 1,
  name: 'Historia Clínica de Recién Nacido',
  description: 'Historia clínica neonatal completa',
  nomStandard: 'BOTH',
  sections: [
    { id: 'sec_madre', title: '1. Datos Maternos y Control Prenatal', order: 1, locked: true },
    { id: 'sec_nacimiento', title: '2. Datos del Parto y Nacimiento', order: 2, locked: true },
    { id: 'sec_valoracion', title: '3. Valoración Inmediata del Neonato', order: 3, locked: true },
    { id: 'sec_profilaxis', title: '4. Profilaxis y Tamizajes', order: 4, locked: true },
    { id: 'sec_exploracion', title: '5. Exploración Física Neonatal', order: 5, locked: true },
    { id: 'sec_dx', title: '6. Diagnósticos y Plan', order: 6, locked: true },
    { id: 'sec_firma', title: '7. Médico Neonatólogo / Pediatra', order: 7, locked: true },
  ],
  fields: mergeFieldsById(HC_FIELDS, HC_RN_SPECIFIC_FIELDS),
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  locked: true,
};

// ============================================================================
// DICCIONARIO Y RESOLUCIÓN DE FORMATOS MADRE
// ============================================================================

export const MASTER_SCHEMAS: Record<string, MasterSchema> = {
  historia_clinica: HISTORIA_CLINICA_MASTER_SCHEMA,
  nota_evolucion: NOTA_EVOLUCION_MASTER_SCHEMA,
  sol_interconsulta: SOL_INTERCONSULTA_MASTER_SCHEMA,
  sol_lab: SOL_LAB_MASTER_SCHEMA,
  sol_imagen: SOL_IMAGEN_MASTER_SCHEMA,
  nota_receta: NOTA_RECETA_MASTER_SCHEMA,
  nota_resumen: NOTA_RESUMEN_MASTER_SCHEMA,
  sol_consentimiento: SOL_CONSENTIMIENTO_MASTER_SCHEMA,
  hc_ped: HC_PED_MASTER_SCHEMA,
  hc_rn: HC_RN_MASTER_SCHEMA,
};

export function getMasterSchema(id: string, version = 1): MasterSchema | null {
  const schema = MASTER_SCHEMAS[id];
  if (!schema) return null;
  if (schema.version !== version) return null;
  return schema;
}

export function listMasterSchemas(): MasterSchema[] {
  return Object.values(MASTER_SCHEMAS);
}
