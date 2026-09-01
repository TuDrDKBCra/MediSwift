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

export function autorellenarNegados(nota: NotaMedicaNom004): NotaMedicaNom004 {
  const updated = { ...nota };
  if (!updated.antecedentesHeredofamiliares?.trim()) {
    updated.antecedentesHeredofamiliares =
      'Heredofamiliares interrogados y negados para diabetes mellitus, hipertensión arterial, cardiopatías, nefropatías, neoplasias o enfermedades infectocontagiosas de relevancia.';
  }
  if (!updated.antecedentesPersonalesNoPatologicos?.trim()) {
    updated.antecedentesPersonalesNoPatologicos =
      'Habitación con servicios básicos completos. Hábitos higiénico-dietéticos adecuados. Toxicomanías interrogadas y negadas (tabaquismo, alcoholismo, drogas ilícitas negados).';
  }
  if (!updated.antecedentesPersonalesPatologicos?.trim()) {
    updated.antecedentesPersonalesPatologicos =
      'Patologías crónico-degenerativas, quirúrgicos, traumáticos, alérgicos y transfusionales interrogados y negados.';
  }
  if (!updated.alergias?.trim()) {
    updated.alergias =
      'Negadas (alergias a medicamentos, alimentos y sustancias de contacto interrogadas y negadas).';
  }
  if (!updated.interrogatorioAparatosSistemas?.trim()) {
    updated.interrogatorioAparatosSistemas =
      'Interrogatorio por aparatos y sistemas sin sintomatología aguda ni antecedentes de relevancia referidos.';
  }
  return updated;
}

export function compileNotaMedicaText(nota: NotaMedicaNom004): string {
  const blocks: string[] = [];

  if (nota.motivoConsulta?.trim()) {
    blocks.push(`MOTIVO DE CONSULTA\n${nota.motivoConsulta.trim()}`);
  }
  if (nota.padecimientoActual?.trim()) {
    blocks.push(`PADECIMIENTO ACTUAL\n${nota.padecimientoActual.trim()}`);
  }
  if (nota.antecedentesHeredofamiliares?.trim()) {
    blocks.push(`ANTECEDENTES HEREDO-FAMILIARES\n${nota.antecedentesHeredofamiliares.trim()}`);
  }
  if (nota.antecedentesPersonalesNoPatologicos?.trim()) {
    blocks.push(`ANTECEDENTES PERSONALES NO PATOLÓGICOS\n${nota.antecedentesPersonalesNoPatologicos.trim()}`);
  }
  if (nota.antecedentesPersonalesPatologicos?.trim()) {
    blocks.push(`ANTECEDENTES PERSONALES PATOLÓGICOS\n${nota.antecedentesPersonalesPatologicos.trim()}`);
  }
  if (nota.alergias?.trim()) {
    blocks.push(`ALERGIAS\n${nota.alergias.trim()}`);
  }
  if (nota.antecedentesGinecoObstetricos?.trim()) {
    blocks.push(`ANTECEDENTES GINECO-OBSTÉTRICOS\n${nota.antecedentesGinecoObstetricos.trim()}`);
  }
  if (nota.interrogatorioAparatosSistemas?.trim()) {
    blocks.push(`INTERROGATORIO POR APARATOS Y SISTEMAS\n${nota.interrogatorioAparatosSistemas.trim()}`);
  }
  if (nota.exploracionFisica?.trim()) {
    blocks.push(`EXPLORACIÓN FÍSICA\n${nota.exploracionFisica.trim()}`);
  }
  if (nota.somatometria?.imc?.trim()) {
    blocks.push(`SOMATOMETRÍA / IMC\nPeso: ${nota.somatometria.peso || '-'} kg | Talla: ${nota.somatometria.talla || '-'} cm | IMC: ${nota.somatometria.imc}`);
  }
  if (nota.estudiosAuxiliares?.trim()) {
    blocks.push(`RESULTADOS DE ESTUDIOS AUXILIARES\n${nota.estudiosAuxiliares.trim()}`);
  }
  if (nota.diagnostico?.trim()) {
    blocks.push(`DIAGNÓSTICO(S) O PROBLEMA(S) CLÍNICO(S)\n${nota.diagnostico.trim()}`);
  }
  if (nota.codigoCie10?.trim()) {
    blocks.push(`CÓDIGO CIE-10\n${nota.codigoCie10.trim()}`);
  }
  if (nota.pronostico?.trim()) {
    blocks.push(`PRONÓSTICO\n${nota.pronostico.trim()}`);
  }
  if (nota.tratamientoPlan?.trim()) {
    blocks.push(`TRATAMIENTO E INDICACIONES\n${nota.tratamientoPlan.trim()}`);
  }

  return blocks.join('\n\n');
}

export function parseNotaFromPatient(
  historia?: NotaMedicaNom004,
  legacy?: string,
): NotaMedicaNom004 {
  if (historia && Object.values(historia).some((v) => typeof v === 'string' ? v?.trim() : Boolean(v))) {
    return { ...emptyNotaNom004(), ...historia };
  }
  if (!legacy?.trim()) return emptyNotaNom004();
  return { ...emptyNotaNom004(), padecimientoActual: legacy };
}