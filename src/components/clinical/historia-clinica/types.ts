import type { Patient } from '../../../types';
import type { NotaMedicaNom004 } from '../../../types/nom004';
import type { UserProfile } from '../../../types/auth';

/**
 * Estructura de datos completa de los 184 campos oficiales de la Historia Clínica de AcheSwift
 */
export interface AcheSwiftHistoriaClinicaData {
  // Sección 1: Ficha de Identificación (Campos 1 a 34)
  apellido_paterno?: string;
  apellido_materno?: string;
  nombres?: string;
  expediente?: string;
  fecha_hc?: string;
  fnac?: string;
  edad?: string;
  curp?: string;
  alergias_lista?: string;
  nombre?: string; // Campo consolidado / oculto
  n_siniestro?: string;
  n_poliza?: string;
  n_reporte?: string;
  n_inciso?: string;
  fecha_ocurrido?: string;
  cinematica?: string;
  plan_tipo?: string;
  causa_atencion_chubb?: string;
  tipo_padecimiento?: string;
  referido?: string;
  cie10?: string;
  relacionado_otro?: string;
  relacionado_otro_cual?: string;
  cpt?: string;
  complicaciones?: string;
  incapacidad_tipo?: string;
  incapacidad_inicio?: string;
  incapacidad_termino?: string;
  terapias_inicio?: string;
  genero?: string;
  tel?: string;
  direccion?: string;
  correo?: string;
  etnico?: string;
  origen?: string;
  ocupacion?: string;
  ecivil?: string;
  religion?: string;
  escolaridad?: string;
  hemotipo?: string;
  fuente?: string;
  servicio?: string;

  // Sección 2: Motivo de Consulta (Campo 35)
  motivo?: string;

  // Sección 3: Padecimiento Actual (Campo 36)
  padecimiento?: string;
  padecimiento_informe?: string;

  // Sección 4: Antecedentes Heredofamiliares (Campos 37 a 46)
  ahf_dm?: string;
  ahf_hta?: string;
  ahf_cardio?: string;
  ahf_tiroides?: string;
  ahf_ca?: string;
  ahf_nefro?: string;
  ahf_mental?: string;
  ahf_tb?: string;
  ahf_asma?: string;
  ahf_otros?: string;

  // Sección 5: Antecedentes Personales No Patológicos (Campos 47 a 58)
  apnp_higiene?: string;
  apnp_alim?: string;
  apnp_bano?: string;
  apnp_dientes?: string;
  apnp_ropa?: string;
  apnp_vivienda?: string;
  apnp_hab?: string;
  apnp_zona?: string;
  apnp_tabaco?: string;
  apnp_alcohol?: string;
  apnp_drogas?: string;
  apnp_otros?: string;

  // Sección 6: Antecedentes Personales Patológicos (Campos 59 a 70)
  app_cirugias?: string;
  app_hosp?: string;
  app_dm?: string;
  app_hta?: string;
  app_tiroides?: string;
  app_ca?: string;
  app_alergias?: string;
  app_trauma?: string;
  app_transf?: string;
  app_infec?: string;
  app_meds?: string;
  app_otros?: string;

  // Sección 7: Antecedentes Gineco-Obstétricos (Campos 71 a 87)
  go_menarca?: string;
  go_ciclos?: string;
  go_fum?: string;
  go_ivsa?: string;
  go_g?: string;
  go_p?: string;
  go_c?: string;
  go_a?: string;
  go_ect?: string;
  go_parejas?: string;
  go_mac?: string;
  go_meno?: string;
  go_pap?: string;
  go_pap_res?: string;
  go_emb?: string;
  go_fpp?: string;
  go_otros?: string;

  // Sección 8: Interrogatorio por Aparatos y Sistemas (Campos 88 a 151)
  // Digestivo (88 a 97)
  dig_dolor?: boolean;
  dig_naus?: boolean;
  dig_vom?: boolean;
  dig_diar?: boolean;
  dig_estr?: boolean;
  dig_agr?: boolean;
  dig_dist?: boolean;
  dig_mel?: boolean;
  dig_hem?: boolean;
  dig_det?: string;

  // Respiratorio (98 a 104)
  resp_tos?: boolean;
  resp_disn?: boolean;
  resp_dolor?: boolean;
  resp_exp?: boolean;
  resp_hem?: boolean;
  resp_sib?: boolean;
  resp_det?: string;

  // Cardiovascular (105 a 111)
  cv_palp?: boolean;
  cv_dolor?: boolean;
  cv_disn?: boolean;
  cv_edema?: boolean;
  cv_sinc?: boolean;
  cv_clau?: boolean;
  cv_det?: string;

  // Genitourinario (112 a 119)
  gu_disu?: boolean;
  gu_pola?: boolean;
  gu_hem?: boolean;
  gu_sec?: boolean;
  gu_inc?: boolean;
  gu_lumb?: boolean;
  gu_disp?: boolean;
  gu_det?: string;

  // Sistema Nervioso (120 a 127)
  sn_cef?: boolean;
  sn_mar?: boolean;
  sn_ver?: boolean;
  sn_conv?: boolean;
  sn_par?: boolean;
  sn_deb?: boolean;
  sn_vis?: boolean;
  sn_det?: string;

  // Músculo-Esquelético (128 a 134)
  me_mia?: boolean;
  me_art?: boolean;
  me_rig?: boolean;
  me_lim?: boolean;
  me_con?: boolean;
  me_dol?: boolean;
  me_det?: string;

  // Endócrino / Metabólico (135 a 140)
  en_poliu?: boolean;
  en_polid?: boolean;
  en_polif?: boolean;
  en_peso?: boolean;
  en_temp?: boolean;
  en_det?: string;

  // Piel y Anexos (141 a 146)
  piel_pru?: boolean;
  piel_eru?: boolean;
  piel_ulc?: boolean;
  piel_col?: boolean;
  piel_cab?: boolean;
  piel_det?: string;

  // Hematológico (147 a 151)
  hem_sang?: boolean;
  hem_equ?: boolean;
  hem_pet?: boolean;
  hem_ade?: boolean;
  hem_det?: string;

  // Sección 9: Exploración Física y Somatometría (Campos 152 a 169)
  peso?: string;
  talla?: string;
  imc?: string;
  pa?: string;
  fc?: string;
  fr?: string;
  temp?: string;
  sato2?: string;
  habitus?: string;
  ef_piel?: string;
  ef_cabeza?: string;
  ef_torax?: string;
  ef_cv?: string;
  ef_abd?: string;
  ef_gen?: string;
  ef_ext?: string;
  ef_neuro?: string;
  ef_columna?: string;

  // Sección 10: Estudios de Laboratorio y Gabinete (Campo 170)
  estudios?: string;

  // Sección 11: Diagnósticos (Campo 171)
  dx?: string;

  // Sección 12: Pronóstico (Campos 172 y 173)
  pronostico?: string;
  pronostico_fund?: string;

  // Sección 13: Plan de Manejo (Campo 174)
  plan?: string;

  // Sección 14: Médico Tratante y Establecimiento (Campos 175 a 184)
  med_firmante_id?: string;
  med_nombre?: string;
  med_cedula?: string;
  med_universidad?: string;
  med_caracter?: string;
  med_firma?: string;
  med_fecha?: string;
  med_estab?: string;
  med_dom?: string;
  med_sello?: string;

  // Campos adicionales dinámicos
  [key: string]: any;
}

/**
 * Props para las 14 secciones modulares
 */
export interface BaseSectionProps {
  data: AcheSwiftHistoriaClinicaData;
  onChangeField: (key: keyof AcheSwiftHistoriaClinicaData, value: any) => void;
  readOnly?: boolean;
  printPreviewMode?: boolean;
  patient?: Patient;
  sectionNumber?: string;
}

/**
 * Props del orquestador principal AcheSwiftHistoriaClinicaSheet
 */
export interface AcheSwiftHistoriaClinicaSheetProps {
  patient: Patient;
  nota: NotaMedicaNom004;
  modalidad?: 'adulto' | 'pediatrico' | 'rn';
  onChangeNota?: (updater: (prev: NotaMedicaNom004) => NotaMedicaNom004) => void;
  onChange?: (key: keyof NotaMedicaNom004, value: string) => void;
  onSiniestroChange?: (field: string, value: string) => void;
  onSavePatient?: (partial: Partial<Patient>) => void;
  profile?: UserProfile | null;
  readOnly?: boolean;
  onAutorellenarNeg?: () => void;
  printPreviewMode?: boolean;
  wrapWithCanvas?: boolean;
  institution?: any;
}
