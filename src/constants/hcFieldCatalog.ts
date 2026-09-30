/**
 * Catálogo de mapeo HC nativa → informes de aseguradora.
 *
 * Las 184 claves coinciden 1:1 con `AcheSwiftHistoriaClinicaData`
 * y con los `name=` de las 14 secciones. No renombrar.
 *
 * El grupo `ficha` son atajos HIS (folio, hospital, médico de sesión)
 * que no forman parte de los 184 pero sí se usan en informes.
 */

export type HcCatalogGroup =
  | 'identificacion'
  | 'siniestro'
  | 'motivo'
  | 'padecimiento'
  | 'ahf'
  | 'apnp'
  | 'app'
  | 'ago'
  | 'ipas'
  | 'exploracion'
  | 'estudios'
  | 'diagnostico'
  | 'pronostico'
  | 'plan'
  | 'medico'
  | 'ficha';

export interface HcCatalogField {
  key: string;
  label: string;
  group: HcCatalogGroup;
  groupLabel: string;
  /** Textos extra para el motor de sugerencias (sin cambiar la clave). */
  aliases?: string[];
  kind: 'text' | 'boolean';
}

export const HC_CATALOG_GROUP_ORDER: HcCatalogGroup[] = [
  'identificacion',
  'siniestro',
  'motivo',
  'padecimiento',
  'ahf',
  'apnp',
  'app',
  'ago',
  'ipas',
  'exploracion',
  'estudios',
  'diagnostico',
  'pronostico',
  'plan',
  'medico',
  'ficha',
];

export const HC_CATALOG_GROUP_LABELS: Record<HcCatalogGroup, string> = {
  identificacion: '1. Ficha de identificación',
  siniestro: '1b. Siniestro / convenio',
  motivo: '2. Motivo de consulta',
  padecimiento: '3. Padecimiento actual',
  ahf: '4. Antecedentes heredofamiliares',
  apnp: '5. Antecedentes no patológicos',
  app: '6. Antecedentes patológicos',
  ago: '7. Antecedentes gineco-obstétricos',
  ipas: '8. Aparatos y sistemas',
  exploracion: '9. Exploración física',
  estudios: '10. Estudios',
  diagnostico: '11. Diagnósticos',
  pronostico: '12. Pronóstico',
  plan: '13. Plan de manejo',
  medico: '14. Médico tratante',
  ficha: 'Ficha HIS / hospital',
};

const G = HC_CATALOG_GROUP_LABELS;

function t(
  key: string,
  label: string,
  group: HcCatalogGroup,
  aliases?: string[],
  kind: 'text' | 'boolean' = 'text',
): HcCatalogField {
  return { key, label, group, groupLabel: G[group], aliases, kind };
}

export const HC_FIELD_CATALOG: HcCatalogField[] = [
  // ── 1. Identificación (1–34; siniestro se agrupa aparte para el dropdown) ──
  t('apellido_paterno', 'Apellido paterno', 'identificacion', ['apellido', 'paterno']),
  t('apellido_materno', 'Apellido materno', 'identificacion', ['materno']),
  t('nombres', 'Nombre(s)', 'identificacion', ['nombre', 'nombres del paciente']),
  t('nombre', 'Nombre completo (oculto HC)', 'identificacion', ['nombre completo', 'paciente']),
  t('expediente', 'Expediente / Folio', 'identificacion', ['folio', 'expediente', 'id']),
  t('fecha_hc', 'Fecha HC', 'identificacion', ['fecha historia', 'fecha elaboracion']),
  t('fnac', 'Fecha nacimiento', 'identificacion', ['fecha de nacimiento', 'nacimiento']),
  t('edad', 'Edad', 'identificacion'),
  t('curp', 'CURP / ID paciente', 'identificacion', ['curp']),
  t('alergias_lista', 'Alergias (lista)', 'identificacion', ['alergias', 'alérgico']),
  t('genero', 'Género', 'identificacion', ['sexo', 'masculino', 'femenino']),
  t('tel', 'Teléfono', 'identificacion', ['telefono', 'celular']),
  t('direccion', 'Dirección', 'identificacion', ['domicilio']),
  t('correo', 'Correo', 'identificacion', ['email']),
  t('etnico', 'Grupo étnico', 'identificacion'),
  t('origen', 'Lugar de origen', 'identificacion'),
  t('ocupacion', 'Ocupación', 'identificacion'),
  t('ecivil', 'Estado civil', 'identificacion'),
  t('religion', 'Religión', 'identificacion'),
  t('escolaridad', 'Escolaridad', 'identificacion'),
  t('hemotipo', 'Hemotipo', 'identificacion', ['grupo sanguineo', 'rh']),
  t('fuente', 'Fuente de información', 'identificacion'),
  t('servicio', 'Servicio / Cuarto', 'identificacion', ['cama', 'habitacion', 'servicio']),

  t('n_siniestro', 'N° Siniestro', 'siniestro', ['siniestro', 'no siniestro']),
  t('n_poliza', 'N° Póliza', 'siniestro', ['poliza', 'póliza', 'no poliza']),
  t('n_reporte', 'N° Reporte', 'siniestro', ['reporte']),
  t('n_inciso', 'N° Inciso', 'siniestro', ['inciso']),
  t('fecha_ocurrido', 'Fecha ocurrido siniestro', 'siniestro', ['fecha del evento', 'fecha accidente']),
  t('cinematica', 'Cinemática de trauma', 'siniestro', ['cinematica', 'mecanismo']),
  t('plan_tipo', 'Tipo plan de manejo', 'siniestro', ['plan medico', 'tipo plan']),
  t('tipo_padecimiento', 'Tipo de padecimiento', 'siniestro'),
  t('referido', 'Referido por otro médico', 'siniestro', ['referido']),
  t('cie10', 'Código CIE-10', 'siniestro', ['cie', 'cie-10', 'codigo cie']),
  t('relacionado_otro', 'Relacionado con otro padecimiento', 'siniestro'),

  // ── 2–3 ──
  t('motivo', 'Motivo principal', 'motivo', [
    'motivo de consulta',
    'motivo de atencion',
    'motivo de ingreso',
  ]),
  t('padecimiento', 'Descripción del padecimiento actual', 'padecimiento', [
    'padecimiento actual',
    'padecimiento',
    'enfermedad actual',
    'pa',
  ]),

  // ── 4. AHF ──
  t('ahf_dm', 'AHF — Diabetes mellitus', 'ahf', ['diabetes familiar', 'dm familiar']),
  t('ahf_hta', 'AHF — Hipertensión arterial', 'ahf', ['hipertension familiar']),
  t('ahf_cardio', 'AHF — Cardiopatías', 'ahf'),
  t('ahf_tiroides', 'AHF — Tiroidopatías', 'ahf'),
  t('ahf_ca', 'AHF — Cáncer', 'ahf', ['cancer familiar']),
  t('ahf_nefro', 'AHF — Nefropatías', 'ahf'),
  t('ahf_mental', 'AHF — Enf. mentales / psiquiátricas', 'ahf'),
  t('ahf_tb', 'AHF — Tuberculosis', 'ahf'),
  t('ahf_asma', 'AHF — Asma / Alergias', 'ahf'),
  t('ahf_otros', 'AHF — Otros', 'ahf', [
    'antecedentes heredofamiliares',
    'antecedentes heredo-familiares',
    'ahf',
  ]),

  // ── 5. APNP ──
  t('apnp_higiene', 'Hábitos higiénicos', 'apnp'),
  t('apnp_alim', 'Alimentación adecuada', 'apnp', ['alimentacion']),
  t('apnp_bano', 'Baño diario', 'apnp'),
  t('apnp_dientes', 'Lavado dental diario', 'apnp'),
  t('apnp_ropa', 'Cambio de ropa diario', 'apnp'),
  t('apnp_vivienda', 'Vivienda (tipo / servicios)', 'apnp'),
  t('apnp_hab', 'N° habitantes / hacinamiento', 'apnp'),
  t('apnp_zona', 'Zona (urbana / rural / marginada)', 'apnp'),
  t('apnp_tabaco', 'Tabaquismo', 'apnp', ['tabaco', 'cigarros']),
  t('apnp_alcohol', 'Alcoholismo', 'apnp', ['alcohol']),
  t('apnp_drogas', 'Drogas / sustancias psicoactivas', 'apnp', ['drogas']),
  t('apnp_otros', 'APNP — Otros hábitos', 'apnp', [
    'antecedentes personales no patologicos',
    'antecedentes no patologicos',
    'apnp',
  ]),

  // ── 6. APP ──
  t('app_cirugias', 'Cirugías previas', 'app', ['cirugias', 'qx']),
  t('app_hosp', 'Hospitalizaciones', 'app'),
  t('app_dm', 'APP — Diabetes mellitus', 'app', ['diabetes', 'dm']),
  t('app_hta', 'APP — Hipertensión arterial', 'app', ['hipertension', 'hta']),
  t('app_tiroides', 'APP — Tiroidopatías', 'app'),
  t('app_ca', 'APP — Cáncer', 'app'),
  t('app_alergias', 'Alergias (meds / alimentos / otras)', 'app', ['alergias']),
  t('app_trauma', 'Traumatismos / fracturas', 'app', ['trauma', 'fracturas']),
  t('app_transf', 'Transfusiones', 'app'),
  t('app_infec', 'Enf. infectocontagiosas', 'app'),
  t('app_meds', 'Medicamentos actuales', 'app', ['medicamentos', 'tratamiento actual']),
  t('app_otros', 'APP — Otros', 'app', [
    'antecedentes personales patologicos',
    'antecedentes patologicos',
    'antecedentes patológicos',
    'app',
  ]),

  // ── 7. GO ──
  t('go_menarca', 'Menarca', 'ago'),
  t('go_ciclos', 'Ciclos / Ritmo', 'ago'),
  t('go_fum', 'FUM', 'ago', ['fecha ultima menstruacion']),
  t('go_ivsa', 'IVSA', 'ago'),
  t('go_g', 'Gestas (G)', 'ago', ['gestas']),
  t('go_p', 'Partos (P)', 'ago', ['partos']),
  t('go_c', 'Cesáreas (C)', 'ago', ['cesareas']),
  t('go_a', 'Abortos (A)', 'ago', ['abortos']),
  t('go_ect', 'Ectópicos', 'ago'),
  t('go_parejas', '# Parejas', 'ago'),
  t('go_mac', 'MAC', 'ago', ['metodo anticonceptivo']),
  t('go_meno', 'Menopausia', 'ago'),
  t('go_pap', 'Últ. Papanicolau', 'ago', ['papanicolaou', 'pap']),
  t('go_pap_res', 'Resultado Pap', 'ago'),
  t('go_emb', 'Embarazo actual', 'ago', ['embarazo']),
  t('go_fpp', 'FPP', 'ago', ['fecha probable parto']),
  t('go_otros', 'AGO — Otros / Observaciones', 'ago', [
    'antecedentes gineco obstetricos',
    'ginecoobstetricos',
    'ago',
  ]),

  // ── 8. IPAS ──
  t('dig_dolor', 'Digestivo — Dolor', 'ipas', undefined, 'boolean'),
  t('dig_naus', 'Digestivo — Náuseas', 'ipas', undefined, 'boolean'),
  t('dig_vom', 'Digestivo — Vómito', 'ipas', undefined, 'boolean'),
  t('dig_diar', 'Digestivo — Diarrea', 'ipas', undefined, 'boolean'),
  t('dig_estr', 'Digestivo — Estreñimiento', 'ipas', undefined, 'boolean'),
  t('dig_agr', 'Digestivo — Agruras', 'ipas', undefined, 'boolean'),
  t('dig_dist', 'Digestivo — Distensión', 'ipas', undefined, 'boolean'),
  t('dig_mel', 'Digestivo — Melena', 'ipas', undefined, 'boolean'),
  t('dig_hem', 'Digestivo — Hematemesis', 'ipas', undefined, 'boolean'),
  t('dig_det', 'Digestivo — Detalle', 'ipas', ['aparato digestivo']),
  t('resp_tos', 'Respiratorio — Tos', 'ipas', undefined, 'boolean'),
  t('resp_disn', 'Respiratorio — Disnea', 'ipas', undefined, 'boolean'),
  t('resp_dolor', 'Respiratorio — Dolor torácico', 'ipas', undefined, 'boolean'),
  t('resp_exp', 'Respiratorio — Expectoración', 'ipas', undefined, 'boolean'),
  t('resp_hem', 'Respiratorio — Hemoptisis', 'ipas', undefined, 'boolean'),
  t('resp_sib', 'Respiratorio — Sibilancias', 'ipas', undefined, 'boolean'),
  t('resp_det', 'Respiratorio — Detalle', 'ipas'),
  t('cv_palp', 'Cardiovascular — Palpitaciones', 'ipas', undefined, 'boolean'),
  t('cv_dolor', 'Cardiovascular — Dolor precordial', 'ipas', undefined, 'boolean'),
  t('cv_disn', 'Cardiovascular — Disnea esfuerzo', 'ipas', undefined, 'boolean'),
  t('cv_edema', 'Cardiovascular — Edema', 'ipas', undefined, 'boolean'),
  t('cv_sinc', 'Cardiovascular — Síncope', 'ipas', undefined, 'boolean'),
  t('cv_clau', 'Cardiovascular — Claudicación', 'ipas', undefined, 'boolean'),
  t('cv_det', 'Cardiovascular — Detalle', 'ipas'),
  t('gu_disu', 'Genitourinario — Disuria', 'ipas', undefined, 'boolean'),
  t('gu_pola', 'Genitourinario — Polaquiuria', 'ipas', undefined, 'boolean'),
  t('gu_hem', 'Genitourinario — Hematúria', 'ipas', undefined, 'boolean'),
  t('gu_sec', 'Genitourinario — Secreción', 'ipas', undefined, 'boolean'),
  t('gu_inc', 'Genitourinario — Incontinencia', 'ipas', undefined, 'boolean'),
  t('gu_lumb', 'Genitourinario — Dolor lumbar', 'ipas', undefined, 'boolean'),
  t('gu_disp', 'Genitourinario — Dispareunia', 'ipas', undefined, 'boolean'),
  t('gu_det', 'Genitourinario — Detalle', 'ipas'),
  t('sn_cef', 'Sistema nervioso — Cefalea', 'ipas', undefined, 'boolean'),
  t('sn_mar', 'Sistema nervioso — Mareo', 'ipas', undefined, 'boolean'),
  t('sn_ver', 'Sistema nervioso — Vértigo', 'ipas', undefined, 'boolean'),
  t('sn_conv', 'Sistema nervioso — Convulsiones', 'ipas', undefined, 'boolean'),
  t('sn_par', 'Sistema nervioso — Parestesias', 'ipas', undefined, 'boolean'),
  t('sn_deb', 'Sistema nervioso — Debilidad', 'ipas', undefined, 'boolean'),
  t('sn_vis', 'Sistema nervioso — Alt. visión/audición/olfato', 'ipas', undefined, 'boolean'),
  t('sn_det', 'Sistema nervioso — Detalle', 'ipas'),
  t('me_mia', 'Músculo-esquelético — Mialgias', 'ipas', undefined, 'boolean'),
  t('me_art', 'Músculo-esquelético — Artralgias', 'ipas', undefined, 'boolean'),
  t('me_rig', 'Músculo-esquelético — Rigidez', 'ipas', undefined, 'boolean'),
  t('me_lim', 'Músculo-esquelético — Limitación mov', 'ipas', undefined, 'boolean'),
  t('me_con', 'Músculo-esquelético — Contractura', 'ipas', undefined, 'boolean'),
  t('me_dol', 'Músculo-esquelético — Dolor cervical/dorsal/lumbar', 'ipas', undefined, 'boolean'),
  t('me_det', 'Músculo-esquelético — Detalle', 'ipas'),
  t('en_poliu', 'Endócrino — Poliuria', 'ipas', undefined, 'boolean'),
  t('en_polid', 'Endócrino — Polidipsia', 'ipas', undefined, 'boolean'),
  t('en_polif', 'Endócrino — Polifagia', 'ipas', undefined, 'boolean'),
  t('en_peso', 'Endócrino — Pérdida/ganancia peso', 'ipas', undefined, 'boolean'),
  t('en_temp', 'Endócrino — Intol. calor/frío', 'ipas', undefined, 'boolean'),
  t('en_det', 'Endócrino — Detalle', 'ipas'),
  t('piel_pru', 'Piel — Prurito', 'ipas', undefined, 'boolean'),
  t('piel_eru', 'Piel — Erupciones', 'ipas', undefined, 'boolean'),
  t('piel_ulc', 'Piel — Úlceras', 'ipas', undefined, 'boolean'),
  t('piel_col', 'Piel — Cambio coloración', 'ipas', undefined, 'boolean'),
  t('piel_cab', 'Piel — Caída cabello', 'ipas', undefined, 'boolean'),
  t('piel_det', 'Piel y anexos — Detalle', 'ipas'),
  t('hem_sang', 'Hematológico — Sangrado fácil', 'ipas', undefined, 'boolean'),
  t('hem_equ', 'Hematológico — Equimosis', 'ipas', undefined, 'boolean'),
  t('hem_pet', 'Hematológico — Petequias', 'ipas', undefined, 'boolean'),
  t('hem_ade', 'Hematológico — Adenopatías', 'ipas', undefined, 'boolean'),
  t('hem_det', 'Hematológico — Detalle', 'ipas', [
    'interrogatorio por aparatos y sistemas',
    'aparatos y sistemas',
    'ipas',
  ]),

  // ── 9. Exploración ──
  t('peso', 'Peso (kg)', 'exploracion'),
  t('talla', 'Talla (cm)', 'exploracion'),
  t('imc', 'IMC', 'exploracion'),
  t('pa', 'PA (mmHg)', 'exploracion', ['tension arterial', 'ta', 'presion arterial']),
  t('fc', 'FC (lpm)', 'exploracion', ['frecuencia cardiaca']),
  t('fr', 'FR (rpm)', 'exploracion', ['frecuencia respiratoria']),
  t('temp', 'Temp (°C)', 'exploracion', ['temperatura']),
  t('sato2', 'SatO₂ (%)', 'exploracion', ['saturacion', 'spo2', 'oximetria']),
  t('habitus', 'Habitus exterior', 'exploracion', ['habitus', 'estado general']),
  t('ef_piel', 'Piel y anexos', 'exploracion'),
  t('ef_cabeza', 'Cabeza y cuello', 'exploracion'),
  t('ef_torax', 'Tórax / Pulmones', 'exploracion'),
  t('ef_cv', 'Cardiovascular (EF)', 'exploracion'),
  t('ef_abd', 'Abdomen', 'exploracion'),
  t('ef_gen', 'Genitales', 'exploracion'),
  t('ef_ext', 'Extremidades', 'exploracion'),
  t('ef_neuro', 'Neurológico', 'exploracion'),
  t('ef_columna', 'Columna / Músculo-esquelético', 'exploracion', [
    'exploracion fisica',
    'exploración física',
  ]),

  // ── 10–13 ──
  t('estudios', 'Estudios', 'estudios', [
    'estudios de laboratorio',
    'gabinete',
    'estudios auxiliares',
    'labs',
  ]),
  t('dx', 'Diagnóstico(s) seleccionados', 'diagnostico', [
    'diagnostico',
    'diagnóstico',
    'diagnostico principal',
    'padecimiento o diagnostico',
    'impresion diagnostica',
  ]),
  t('pronostico', 'Pronóstico', 'pronostico'),
  t('pronostico_fund', 'Fundamento del pronóstico', 'pronostico', ['complicaciones']),
  t('plan', 'Plan de manejo', 'plan', [
    'tratamiento',
    'plan de tratamiento',
    'indicaciones',
    'tratamiento e indicaciones',
  ]),

  // ── 14. Médico ──
  t('med_firmante_id', 'ID del médico firmante', 'medico'),
  t('med_nombre', 'Médico(a) que firma', 'medico', ['medico', 'nombre del medico', 'tratante']),
  t('med_cedula', 'Cédula profesional', 'medico', ['cedula', 'cedula profesional']),
  t('med_universidad', 'Universidad de egreso', 'medico'),
  t('med_caracter', 'Carácter / Especialidad', 'medico', ['especialidad']),
  t('med_firma', 'Firma (texto)', 'medico'),
  t('med_fecha', 'Fecha y hora de elaboración', 'medico'),
  t('med_estab', 'Establecimiento / Consultorio', 'medico', ['hospital', 'unidad']),
  t('med_dom', 'Domicilio del establecimiento', 'medico'),
  t('med_sello', 'Sello', 'medico'),

  // ── Ficha HIS (no son de los 184; el resolver los entiende) ──
  t('ficha_folio', 'Folio HIS (id paciente)', 'ficha', ['folio hospitalario']),
  t('ficha_nombre_completo', 'Nombre completo HIS', 'ficha'),
  t('ficha_hospital', 'Nombre del hospital', 'ficha', ['mediswift', 'medica de la ciudad']),
  t('ficha_lugar', 'Ciudad / lugar', 'ficha', ['mexicali']),
  t('ficha_medico_sesion', 'Médico en sesión', 'ficha'),
];

const BY_KEY = new Map(HC_FIELD_CATALOG.map((f) => [f.key, f]));

export function findHcCatalogField(key: string | null | undefined): HcCatalogField | undefined {
  if (!key) return undefined;
  return BY_KEY.get(key);
}

export function hcCatalogGrouped(): Array<{ group: HcCatalogGroup; groupLabel: string; fields: HcCatalogField[] }> {
  return HC_CATALOG_GROUP_ORDER.map((group) => ({
    group,
    groupLabel: HC_CATALOG_GROUP_LABELS[group],
    fields: HC_FIELD_CATALOG.filter((f) => f.group === group),
  })).filter((g) => g.fields.length > 0);
}

/** 184 claves nativas (excluye el grupo `ficha`). */
export function nativeHcFieldCount(): number {
  return HC_FIELD_CATALOG.filter((f) => f.group !== 'ficha').length;
}
