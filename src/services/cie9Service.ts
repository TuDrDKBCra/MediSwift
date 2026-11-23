export interface Cie9Item {
  codigo: string;
  descripcion: string;
  categoria?: string;
}

export const CIE9_CATALOG: Cie9Item[] = [
  // Intervenciones de Urgencias y Consultorio
  { codigo: '86.59', descripcion: 'Sutura de piel y tejido subcutáneo de otras localizaciones (heridas, laceraciones)', categoria: 'Cirugía menor y piel' },
  { codigo: '86.04', descripcion: 'Incisión con drenaje de piel y tejido subcutáneo (abscesos, forúnculos)', categoria: 'Cirugía menor y piel' },
  { codigo: '86.22', descripcion: 'Desbridamiento de herida o infección de piel', categoria: 'Cirugía menor y piel' },
  { codigo: '86.28', descripcion: 'Desbridamiento no excisional de herida o quemadura', categoria: 'Cirugía menor y piel' },
  { codigo: '89.52', descripcion: 'Electrocardiograma (ECG de 12 derivaciones)', categoria: 'Diagnóstico y Monitoreo' },
  { codigo: '89.54', descripcion: 'Monitoreo electrocardiógrafo ambulatorio (Holter / Telemetría continua)', categoria: 'Diagnóstico y Monitoreo' },
  { codigo: '96.04', descripcion: 'Inserción de tubo endotraqueal (Intubación orotraqueal de urgencia)', categoria: 'Vía Aérea y Reanimación' },
  { codigo: '96.71', descripcion: 'Ventilación mecánica continua por menos de 96 horas', categoria: 'Vía Aérea y Reanimación' },
  { codigo: '96.72', descripcion: 'Ventilación mecánica continua por 96 horas o más', categoria: 'Vía Aérea y Reanimación' },
  { codigo: '38.93', descripcion: 'Cateterismo venoso central (Colocación de catéter subclavio/yugular)', categoria: 'Vía Vascular' },
  { codigo: '38.91', descripcion: 'Punción arterial para gasometría', categoria: 'Vía Vascular' },
  { codigo: '99.18', descripcion: 'Inyección o infusión de electrolitos / líquidos IV', categoria: 'Terapia Médica' },
  { codigo: '99.04', descripcion: 'Transfusión de concentrado de eritrocitos', categoria: 'Terapia Médica' },
  { codigo: '99.05', descripcion: 'Transfusión de plaquetas', categoria: 'Terapia Médica' },
  { codigo: '99.07', descripcion: 'Transfusión de suero o plasma', categoria: 'Terapia Médica' },
  { codigo: '96.07', descripcion: 'Inserción de sonda nasogástrica / lavado gástrico', categoria: 'Gastroenterología' },
  { codigo: '57.94', descripcion: 'Inserción de catéter urinario a permanencia (Sonda Foley)', categoria: 'Urología' },
  { codigo: '93.57', descripcion: 'Aplicación de vendaje / curación de herida', categoria: 'Procedimientos de enfermería' },
  { codigo: '93.54', descripcion: 'Aplicación de férula o yeso', categoria: 'Ortopedia' },
  { codigo: '79.01', descripcion: 'Reducción cerrada de fractura sin fijación interna (húmero, antebrazo, radio)', categoria: 'Ortopedia' },
  { codigo: '79.02', descripcion: 'Reducción cerrada de fractura de tibia y peroné', categoria: 'Ortopedia' },

  // Procedimientos Quirúrgicos Frecuentes
  { codigo: '47.09', descripcion: 'Apendicectomía abierta', categoria: 'Cirugía Abdominal' },
  { codigo: '47.01', descripcion: 'Apendicectomía laparoscópica', categoria: 'Cirugía Abdominal' },
  { codigo: '51.23', descripcion: 'Colecistectomía laparoscópica', categoria: 'Cirugía Abdominal' },
  { codigo: '51.22', descripcion: 'Colecistectomía abierta', categoria: 'Cirugía Abdominal' },
  { codigo: '53.00', descripcion: 'Hernioplastia inguinal unilat. sin prótesis', categoria: 'Cirugía Abdominal' },
  { codigo: '53.05', descripcion: 'Hernioplastia inguinal con colocación de malla protésica', categoria: 'Cirugía Abdominal' },
  { codigo: '53.51', descripcion: 'Reparación de hernia incisional o ventral con malla', categoria: 'Cirugía Abdominal' },
  { codigo: '54.11', descripcion: 'Laparotomía exploratoria', categoria: 'Cirugía Abdominal' },
  { codigo: '54.21', descripcion: 'Laparoscopia diagnóstica', categoria: 'Cirugía Abdominal' },
  { codigo: '73.59', descripcion: 'Asistencia y atención de parto eutócico manual', categoria: 'Gineco-Obstetricia' },
  { codigo: '74.1', descripcion: 'Cesárea segmentaria baja', categoria: 'Gineco-Obstetricia' },
  { codigo: '69.02', descripcion: 'Legrado uterino instrumental postaborto (LUI)', categoria: 'Gineco-Obstetricia' },
  { codigo: '69.52', descripcion: 'Aspiración manual endouterina (AMEU)', categoria: 'Gineco-Obstetricia' },
  { codigo: '68.49', descripcion: 'Histerectomía total abdominal', categoria: 'Gineco-Obstetricia' },

  // Imagenología y Radiología
  { codigo: '87.44', descripcion: 'Radiografía de tórax estándar (PA y Lateral)', categoria: 'Imagenología' },
  { codigo: '87.49', descripcion: 'Otras radiografías de tórax', categoria: 'Imagenología' },
  { codigo: '88.19', descripcion: 'Radiografía de abdomen simple (decúbito y bipedestación)', categoria: 'Imagenología' },
  { codigo: '88.76', descripcion: 'Ultrasonografía diagnóstica de abdomen completo', categoria: 'Imagenología' },
  { codigo: '88.74', descripcion: 'Ultrasonografía diagnóstica del aparato urinario', categoria: 'Imagenología' },
  { codigo: '87.03', descripcion: 'Tomografía axial computarizada de cráneo (TAC)', categoria: 'Imagenología' },
  { codigo: '88.01', descripcion: 'Tomografía axial computarizada de abdomen y pelvis', categoria: 'Imagenología' },
];

function normalizeCie9Text(text: string): string {
  return (text || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export class Cie9Service {
  static search(query: string, limit = 10): Cie9Item[] {
    const q = normalizeCie9Text(query);
    if (!q) return CIE9_CATALOG.slice(0, limit);
    return CIE9_CATALOG.filter(
      (item) =>
        normalizeCie9Text(item.codigo).includes(q) ||
        normalizeCie9Text(item.descripcion).includes(q) ||
        normalizeCie9Text(item.categoria || '').includes(q),
    ).slice(0, limit);
  }

  static getByCode(code: string): Cie9Item | undefined {
    const clean = (code || '').trim();
    return CIE9_CATALOG.find((c) => c.codigo === clean);
  }
}
