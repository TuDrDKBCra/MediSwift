export interface PediatricoInfo {
  // Tutor y Datos Generales
  tutorNombre?: string;
  tutorParentesco?: string;
  tutorTel?: string;

  // Antecedentes Perinatales (Pediatría)
  gesta?: string;
  cpn?: string;
  semanasGestacion?: string;
  tipoParto?: string;
  apgar?: string;
  silverman?: string;
  pesoNacer?: string;
  tallaNacer?: string;
  complicacionesPerinatales?: string;

  // Alimentación y Desarrollo
  alimentacion?: string;
  senoMaterno?: string;
  ablactacion?: string;
  vacunacion?: string;
  desarrolloPsicomotor?: string;
  escolaridad?: string;

  // Datos Maternos (Recién Nacido)
  maternoEdad?: string;
  maternoGrupoyRh?: string;
  maternoCpn?: string;
  maternoPatologias?: string;

  // Parto y Nacimiento (Recién Nacido)
  nacimientoLugar?: string;
  nacimientoHora?: string;
  presentacion?: string;
  liquidoAmniotico?: string;
  clasificacionPeso?: string;
  reanimacion?: string;

  // Valoración Inmediata y Medidas (Recién Nacido)
  apgar1Min?: string;
  apgar5Min?: string;
  apgar10Min?: string;
  perimetroToracico?: string;
  perimetroAbdominal?: string;
  segmentoInferior?: string;
  pie?: string;

  // Tamizajes y Profilaxis (Recién Nacido)
  vitaminaK?: string;
  profilaxisOftalmica?: string;
  vacunaBcg?: string;
  vacunaHepB?: string;
  tamizMetabolico?: string;
  tamizAuditivo?: string;
  tamizCardiaco?: string;

  // Cuidados Inmediatos y Alimentación (Recién Nacido)
  lactanciaMaterna?: string;
  primeraMiccion?: string;
  primerMeconio?: string;
  alojamientoConjunto?: string;
}

export interface SomatometriaInfo {
  peso?: string;
  talla?: string;
  imc?: string;
  cintura?: string;
  perimetroCefalico?: string;
}

export interface AhfStructured {
  dm?: string;
  hta?: string;
  cardio?: string;
  tiroides?: string;
  ca?: string;
  nefro?: string;
  mental?: string;
  tb?: string;
  asma?: string;
  otros?: string;
}

export interface ApnpStructured {
  higiene?: string;
  alim?: string;
  bano?: string;
  dientes?: string;
  ropa?: string;
  vivienda?: string;
  hab?: string;
  zona?: string;
  tabaco?: string;
  alcohol?: string;
  drogas?: string;
  otros?: string;
}

export interface AppStructured {
  cirugias?: string;
  hosp?: string;
  dm?: string;
  hta?: string;
  tiroides?: string;
  ca?: string;
  alergias?: string;
  trauma?: string;
  transf?: string;
  infec?: string;
  meds?: string;
  otros?: string;
}

export interface AgoStructured {
  menarca?: string;
  ciclos?: string;
  fum?: string;
  ivsa?: string;
  g?: string;
  p?: string;
  c?: string;
  a?: string;
  ect?: string;
  parejas?: string;
  mac?: string;
  meno?: string;
  pap?: string;
  papRes?: string;
  emb?: string;
  fpp?: string;
  otros?: string;
}

export interface IpasStructured {
  digestivo?: string;
  respiratorio?: string;
  cardiovascular?: string;
  genitourinario?: string;
  nervioso?: string;
  musculoEsqueletico?: string;
  endocrino?: string;
  piel?: string;
  hematoLinfatico?: string;
}

export interface EfStructured {
  habitus?: string;
  piel?: string;
  cabeza?: string;
  torax?: string;
  cardiovascular?: string;
  abdomen?: string;
  genitales?: string;
  extremidades?: string;
  neurologico?: string;
  columna?: string;
}

export interface SiniestroAseguradoraInfo {
  aseguradora?: string;
  nSiniestro?: string;
  nPoliza?: string;
  nReporte?: string;
  nInciso?: string;
  fechaOcurrido?: string;
  cinematica?: string;
  planTipo?: string;
  causaAtencion?: string;
  tipoPadecimiento?: string;
  referido?: string;
  cie10?: string;
  relacionadoOtro?: string;
  relacionadoOtroCual?: string;
  /** Código CPT-4 del procedimiento (Chubb). */
  cpt?: string;
  /** Complicaciones reportadas en informe de aseguradora (Chubb). */
  complicaciones?: string;
  /** Incapacidad (Chubb): 'temporal' | 'permanente' y fechas ISO. */
  incapacidadTipo?: string;
  incapacidadInicio?: string;
  incapacidadTermino?: string;
  terapiasInicio?: string;
}

export interface DemograficosExtra {
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  nombres?: string;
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
}

export interface NotaMedicaNom004 {
  codigoCie10: string;
  motivoConsulta: string;
  padecimientoActual: string;
  antecedentesHeredofamiliares: string;
  antecedentesPersonalesNoPatologicos: string;
  antecedentesPersonalesPatologicos: string;
  alergias?: string;
  antecedentesGinecoObstetricos?: string;
  interrogatorioAparatosSistemas: string;
  exploracionFisica: string;
  somatometria?: SomatometriaInfo;
  estudiosAuxiliares: string;
  diagnostico: string;
  pronostico: string;
  tratamientoPlan: string;
  tipoModalidad?: 'adulto' | 'pediatrico' | 'rn';
  pediatrico?: PediatricoInfo;
  ahfStructured?: AhfStructured;
  apnpStructured?: ApnpStructured;
  appStructured?: AppStructured;
  agoStructured?: AgoStructured;
  ipasStructured?: IpasStructured;
  efStructured?: EfStructured;
  siniestro?: SiniestroAseguradoraInfo;
  demograficos?: DemograficosExtra;
  acheSwiftData?: Record<string, any>;
  firmaDigital?: string;
  firmaDigitalAt?: string;
  firmaDigitalSigner?: string;
  firmaDigitalCedula?: string;
  selloNom024?: string;
}

export const NOM004_SECTIONS: { key: keyof NotaMedicaNom004; label: string; rows: number }[] = [
  { key: 'motivoConsulta', label: 'Motivo de consulta', rows: 2 },
  { key: 'padecimientoActual', label: 'Padecimiento actual', rows: 3 },
  { key: 'antecedentesHeredofamiliares', label: 'Antecedentes heredo-familiares', rows: 2 },
  { key: 'antecedentesPersonalesNoPatologicos', label: 'Antecedentes personales no patológicos', rows: 2 },
  { key: 'antecedentesPersonalesPatologicos', label: 'Antecedentes personales patológicos', rows: 2 },
  { key: 'interrogatorioAparatosSistemas', label: 'Interrogatorio por aparatos y sistemas', rows: 3 },
  { key: 'exploracionFisica', label: 'Exploración física', rows: 4 },
  { key: 'estudiosAuxiliares', label: 'Resultados de estudios auxiliares', rows: 2 },
  { key: 'diagnostico', label: 'Diagnóstico(s) o problema(s) clínico(s)', rows: 2 },
  { key: 'pronostico', label: 'Pronóstico', rows: 1 },
  { key: 'tratamientoPlan', label: 'Tratamiento e indicaciones', rows: 3 },
];

export function emptyNotaNom004(): NotaMedicaNom004 {
  return {
    codigoCie10: '',
    motivoConsulta: '',
    padecimientoActual: '',
    antecedentesHeredofamiliares: '',
    antecedentesPersonalesNoPatologicos: '',
    antecedentesPersonalesPatologicos: '',
    alergias: '',
    antecedentesGinecoObstetricos: '',
    interrogatorioAparatosSistemas: '',
    exploracionFisica: '',
    somatometria: {},
    estudiosAuxiliares: '',
    diagnostico: '',
    pronostico: '',
    tratamientoPlan: '',
    tipoModalidad: 'adulto',
    pediatrico: {},
  };
}

function fieldText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(fieldText).filter(Boolean).join('; ');
  return '';
}

export function autorellenarNegados(nota: NotaMedicaNom004): NotaMedicaNom004 {
  const updated = { ...nota };
  if (!fieldText(updated.antecedentesHeredofamiliares)) {
    updated.antecedentesHeredofamiliares =
      'Heredofamiliares interrogados y negados para diabetes mellitus, hipertensión arterial, cardiopatías, nefropatías, neoplasias o enfermedades infectocontagiosas de relevancia.';
  }
  if (!fieldText(updated.antecedentesPersonalesNoPatologicos)) {
    updated.antecedentesPersonalesNoPatologicos =
      'Habitación con servicios básicos completos. Hábitos higiénico-dietéticos adecuados. Toxicomanías interrogadas y negadas (tabaquismo, alcoholismo, drogas ilícitas negados).';
  }
  if (!fieldText(updated.antecedentesPersonalesPatologicos)) {
    updated.antecedentesPersonalesPatologicos =
      'Patologías crónico-degenerativas, quirúrgicos, traumáticos, alérgicos y transfusionales interrogados y negados.';
  }
  if (!fieldText(updated.alergias)) {
    updated.alergias =
      'Negadas (alergias a medicamentos, alimentos y sustancias de contacto interrogadas y negadas).';
  }
  if (!fieldText(updated.interrogatorioAparatosSistemas)) {
    updated.interrogatorioAparatosSistemas =
      'Interrogatorio por aparatos y sistemas sin sintomatología aguda ni antecedentes de relevancia referidos.';
  }
  return updated;
}

export function compileNotaMedicaText(nota: NotaMedicaNom004): string {
  const blocks: string[] = [];
  const push = (title: string, value: unknown) => {
    const text = fieldText(value);
    if (text) blocks.push(`${title}\n${text}`);
  };

  push('MOTIVO DE CONSULTA', nota.motivoConsulta);
  push('PADECIMIENTO ACTUAL', nota.padecimientoActual);
  push('ANTECEDENTES HEREDO-FAMILIARES', nota.antecedentesHeredofamiliares);
  push('ANTECEDENTES PERSONALES NO PATOLÓGICOS', nota.antecedentesPersonalesNoPatologicos);
  push('ANTECEDENTES PERSONALES PATOLÓGICOS', nota.antecedentesPersonalesPatologicos);
  push('ALERGIAS', nota.alergias);
  push('ANTECEDENTES GINECO-OBSTÉTRICOS', nota.antecedentesGinecoObstetricos);
  push('INTERROGATORIO POR APARATOS Y SISTEMAS', nota.interrogatorioAparatosSistemas);

  if (nota.tipoModalidad === 'pediatrico' && nota.acheSwiftData) {
    const d = nota.acheSwiftData;
    if (d.tutor_nombre) push('TUTOR RESPONSABLE', `${d.tutor_nombre} (${d.tutor_parentesco || 'Tutor'}) - Tel: ${d.tutor_tel || 'No referido'}`);
    if (d.ped_gesta || d.ped_apgar) push('ANTECEDENTES PERINATALES', `Gesta: ${d.ped_gesta || '-'} | CPN: ${d.ped_cpn || '-'} | Parto: ${d.ped_parto || '-'} | APGAR: ${d.ped_apgar || '-'}`);
    if (d.ped_alimentacion || d.ped_desarrollo) push('ALIMENTACIÓN Y DESARROLLO', `${d.ped_alimentacion || ''} | Hitos: ${d.ped_desarrollo || ''}`);
    if (d.ped_vacunas) push('ESQUEMA DE VACUNACIÓN', d.ped_vacunas);
  } else if (nota.tipoModalidad === 'rn' && nota.acheSwiftData) {
    const d = nota.acheSwiftData;
    if (d.rn_madre_nombre) push('DATOS DE LA MADRE', `${d.rn_madre_nombre} (Edad: ${d.rn_madre_edad || '-'}) | Gesta: ${d.rn_gesta || '-'} | Grupo: ${d.rn_madre_grupo || '-'}`);
    if (d.rn_apgar1 || d.rn_silverman) push('VALORACIÓN INMEDIATA DEL RN', `APGAR 1': ${d.rn_apgar1 || '-'} | APGAR 5': ${d.rn_apgar5 || '-'} | Silverman: ${d.rn_silverman || '-'}`);
    if (d.rn_vitk || d.rn_tamiz_met) push('TAMIZAJES Y PROFILAXIS', `Vit K: ${d.rn_vitk || '-'} | Tamiz metabólico: ${d.rn_tamiz_met || '-'}`);
  }

  push('EXPLORACIÓN FÍSICA', nota.exploracionFisica);
  if (fieldText(nota.somatometria?.imc)) {
    blocks.push(
      `SOMATOMETRÍA / IMC\nPeso: ${fieldText(nota.somatometria?.peso) || '-'} kg | Talla: ${fieldText(nota.somatometria?.talla) || '-'} cm | IMC: ${fieldText(nota.somatometria?.imc)}`,
    );
  }
  push('RESULTADOS DE ESTUDIOS AUXILIARES', nota.estudiosAuxiliares);
  push('DIAGNÓSTICO(S) O PROBLEMA(S) CLÍNICO(S)', nota.diagnostico);
  push('CÓDIGO CIE-10', nota.codigoCie10);
  push('PRONÓSTICO', nota.pronostico);
  push('TRATAMIENTO E INDICACIONES', nota.tratamientoPlan);

  return blocks.join('\n\n');
}

function asPlainText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(asPlainText).filter(Boolean).join('; ');
  return '';
}

function normalizePediatrico(raw: unknown): PediatricoInfo | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Record<string, unknown>;
  const out: PediatricoInfo = {};
  for (const [key, val] of Object.entries(src)) {
    (out as Record<string, string>)[key] = asPlainText(val);
  }
  return out;
}

function normalizeSomatometria(raw: unknown): SomatometriaInfo | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Record<string, unknown>;
  return {
    peso: asPlainText(src.peso),
    talla: asPlainText(src.talla),
    imc: asPlainText(src.imc),
    cintura: asPlainText(src.cintura),
    perimetroCefalico: asPlainText(src.perimetroCefalico),
  };
}

export function parseNotaFromPatient(
  historia?: NotaMedicaNom004,
  legacy?: string,
): NotaMedicaNom004 {
  if (historia && Object.values(historia).some((v) => (typeof v === 'string' ? v.trim() : Boolean(v)))) {
    const base = emptyNotaNom004();
    const merged: NotaMedicaNom004 = { ...base, ...historia };
    for (const key of Object.keys(base) as (keyof NotaMedicaNom004)[]) {
      if (key === 'pediatrico' || key === 'somatometria' || key === 'tipoModalidad') continue;
      const val = merged[key];
      if (typeof val !== 'string') {
        (merged as unknown as Record<string, string>)[key] = asPlainText(val);
      }
    }
    merged.alergias = asPlainText(merged.alergias);
    merged.pediatrico = normalizePediatrico(historia.pediatrico) ?? base.pediatrico;
    merged.somatometria = normalizeSomatometria(historia.somatometria) ?? base.somatometria;
    return merged;
  }
  if (!legacy?.trim()) return emptyNotaNom004();
  return { ...emptyNotaNom004(), padecimientoActual: legacy };
}
