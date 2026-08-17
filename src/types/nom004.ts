export interface NotaMedicaNom004 {
  codigoCie10: string;
  motivoConsulta: string;
  padecimientoActual: string;
  antecedentesHeredofamiliares: string;
  antecedentesPersonalesNoPatologicos: string;
  antecedentesPersonalesPatologicos: string;
  interrogatorioAparatosSistemas: string;
  exploracionFisica: string;
  estudiosAuxiliares: string;
  diagnostico: string;
  pronostico: string;
  tratamientoPlan: string;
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
    interrogatorioAparatosSistemas: '',
    exploracionFisica: '',
    estudiosAuxiliares: '',
    diagnostico: '',
    pronostico: '',
    tratamientoPlan: '',
  };
}

export function compileNotaMedicaText(nota: NotaMedicaNom004): string {
  const blocks = NOM004_SECTIONS.map((s) => {
    const v = nota[s.key]?.trim();
    return v ? `${s.label.toUpperCase()}\n${v}` : '';
  }).filter(Boolean);
  if (nota.codigoCie10?.trim()) {
    blocks.push(`CÓDIGO CIE-10\n${nota.codigoCie10.trim()}`);
  }
  return blocks.join('\n\n');
}

export function parseNotaFromPatient(
  historia?: NotaMedicaNom004,
  legacy?: string,
): NotaMedicaNom004 {
  if (historia && Object.values(historia).some((v) => v?.trim())) return { ...emptyNotaNom004(), ...historia };
  if (!legacy?.trim()) return emptyNotaNom004();
  return { ...emptyNotaNom004(), padecimientoActual: legacy };
}