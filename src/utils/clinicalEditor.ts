export type MarkdownFormat = 'bold' | 'italic' | 'bullet' | 'number' | 'heading';

export interface VitalSignsInput {
  ta?: string;
  fc?: string | number;
  fr?: string | number;
  temp?: string | number;
  spo2?: string | number;
  satO2?: string | number;
  glucosa?: string | number;
  peso?: string | number;
  talla?: string | number;
  imc?: string | number;
  presionSistolica?: string | number;
  presionDiastolica?: string | number;
}

export interface PrescriptionTableItem {
  medicamento?: string;
  dosis?: string;
  via?: string;
  frecuencia?: string;
  duracion?: string;
  indicacion?: string;
}

export function applyMarkdownFormat(
  text: string,
  start: number,
  end: number,
  formatType: MarkdownFormat,
): { text: string; newStart: number; newEnd: number } {
  if (start < 0 || end < start || start > text.length || end > text.length) {
    throw new Error('Selection range out of bounds');
  }

  const before = text.slice(0, start);
  const selected = text.slice(start, end);
  const after = text.slice(end);

  if (formatType === 'bold') {
    if (selected.startsWith('**') && selected.endsWith('**') && selected.length >= 4) {
      const unwrapped = selected.slice(2, -2);
      return { text: before + unwrapped + after, newStart: start, newEnd: start + unwrapped.length };
    }
    const target = selected || 'texto';
    const wrapped = `**${target}**`;
    return { text: before + wrapped + after, newStart: start, newEnd: start + wrapped.length };
  }

  if (formatType === 'italic') {
    if (selected.startsWith('*') && selected.endsWith('*') && selected.length >= 2 && !selected.startsWith('**')) {
      const unwrapped = selected.slice(1, -1);
      return { text: before + unwrapped + after, newStart: start, newEnd: start + unwrapped.length };
    }
    const target = selected || 'texto';
    const wrapped = `*${target}*`;
    return { text: before + wrapped + after, newStart: start, newEnd: start + wrapped.length };
  }

  if (formatType === 'bullet') {
    const lines = (selected || text).split('\n');
    const bulleted = lines.map((l) => (l.startsWith('• ') ? l.slice(2) : `• ${l}`)).join('\n');
    if (selected) {
      return { text: before + bulleted + after, newStart: start, newEnd: start + bulleted.length };
    }
    return { text: bulleted, newStart: 0, newEnd: bulleted.length };
  }

  if (formatType === 'number') {
    const lines = (selected || text).split('\n');
    let idx = 1;
    const numbered = lines
      .map((l) => {
        const match = l.match(/^\d+\.\s(.*)$/);
        if (match) return match[1];
        return `${idx++}. ${l}`;
      })
      .join('\n');
    if (selected) {
      return { text: before + numbered + after, newStart: start, newEnd: start + numbered.length };
    }
    return { text: numbered, newStart: 0, newEnd: numbered.length };
  }

  if (formatType === 'heading') {
    const lines = (selected || text).split('\n');
    const headingLines = lines.map((l) => (l.startsWith('## ') ? l.slice(3) : `## ${l}`)).join('\n');
    if (selected) {
      return { text: before + headingLines + after, newStart: start, newEnd: start + headingLines.length };
    }
    return { text: headingLines, newStart: 0, newEnd: headingLines.length };
  }

  return { text, newStart: start, newEnd: end };
}

export function formatVitalSignsBlock(signos?: VitalSignsInput | null): string {
  if (!signos) {
    return 'SIGNOS VITALES:\nTA: ___/___ mmHg | FC: ___ lpm | FR: ___ rpm | Temp: ___ °C | SpO2: ___% | Glucosa: ___ mg/dL';
  }
  const parts: string[] = [];
  if (signos.ta || (signos.presionSistolica && signos.presionDiastolica)) {
    const ta = signos.ta || `${signos.presionSistolica}/${signos.presionDiastolica}`;
    parts.push(`TA: ${ta} mmHg`);
  }
  if (signos.fc) parts.push(`FC: ${signos.fc} lpm`);
  if (signos.fr) parts.push(`FR: ${signos.fr} rpm`);
  if (signos.temp) parts.push(`Temp: ${signos.temp} °C`);
  const spo2 = signos.spo2 ?? signos.satO2;
  if (spo2) parts.push(`SpO2: ${spo2}%`);
  if (signos.glucosa) parts.push(`Glucosa: ${signos.glucosa} mg/dL`);
  if (signos.peso) parts.push(`Peso: ${signos.peso} kg`);
  if (signos.talla) parts.push(`Talla: ${signos.talla} cm`);
  if (signos.imc) parts.push(`IMC: ${signos.imc}`);

  return parts.length > 0 ? `SIGNOS VITALES:\n${parts.join(' | ')}` : 'SIGNOS VITALES: Sin datos registrados.';
}

export const NORMAL_EXAM_TEMPLATES = {
  adulto:
    'HABITUS EXTERIOR: Paciente de edad aparente igual a la cronológica, íntegro, bien conformado, alerta, orientado en tiempo, espacio y persona, cooperador, fascies no dolorosa, marcha normal, sin movimientos anormales.\n' +
    'CABEZA Y CUELLO: Normocéfalo, pupilas isocóricas, normorreflécticas a la luz, faringe sin hiperemia, cuello cilíndrico, sin adenomegalias ni ingurgitación yugular, pulsos carotídeos rítmicos.\n' +
    'TÓRAX / CARDIOPULMONAR: Ruidos cardíacos rítmicos, de buen tono e intensidad, sin soplos ni galopes. Campos pulmonares con adecuado murmullo vesicular bilateral, sin estertores ni sibilancias.\n' +
    'ABDOMEN: Plano, blando, depresible, no doloroso a la palpación superficial ni profunda, sin visceromegalias ni datos de peritonismo, peristalsis normoactiva en los 4 cuadrantes.\n' +
    'EXTREMIDADES: Eutróficas, simétricas, pulsos periféricos palpables y sincrónicos, llenado capilar de 2 segundos, arcos de movilidad completos, sin edema ni deformidades.\n' +
    'NEUROLÓGICO: Consciente, funciones mentales superiores íntegras, pares craneales conservados, sensibilidad y fuerza muscular 5/5 en las 4 extremidades, reflejos osteotendinosos normorreflécticos, Glasgow 15 puntos.',
  pediatrico:
    'HABITUS EXTERIOR: Paciente pediátrico reactivo, hidratado, bien nutrido, afebril, activo y cooperador con el interrogatorio y examen físico.\n' +
    'CABEZA: Fontanela normotensa (o suturas afrontadas según edad), conductos auditivos externos permeables sin secreciones, faringe limpia, dentición adecuada para la edad cronológica.\n' +
    'TÓRAX: Movimientos de amplexión y amplexación simétricos, adecuada entrada y salida de aire en ambos campos pulmonares, ruidos cardíacos rítmicos sin agregados.\n' +
    'ABDOMEN: Blando, globoso a expensas de panículo adiposo fisiológico, no doloroso, sin masas ni visceromegalias, ruidos hidroaéreos presentes.\n' +
    'EXTREMIDADES: Simétricas, arcos de movimiento completos, pulsos femorales bilaterales palpables y simétricos, tono y fuerza muscular adecuados.\n' +
    'NEUROLÓGICO: Alerta, reactivo a estímulos del medio, reflejos adecuados para su etapa del desarrollo psicomotor.',
  rn:
    'RECIÉN NACIDO: Somatometría adecuada para edad gestacional. Llanto vigoroso, tono muscular adecuado con flexión fisiológica de las cuatro extremidades.\n' +
    'CABEZA Y FACIES: Fontanela anterior amplia y normotensa, suturas cabalgadas leves, pabellones auriculares bien implantados, paladar íntegro sin fisuras.\n' +
    'CARDIORRESPIRATORIO: Sin datos de dificultad respiratoria (Silverman-Andersen 0), frecuencia cardíaca rítmica sin soplos, ventilación bilateral simétrica.\n' +
    'ABDOMEN Y CORDÓN: Cordón umbilical con 2 arterias y 1 vena, sin sangrado ni secreciones. Abdomen blando, sin megalias.\n' +
    'GENITALES Y ANO: Genitales de término con morfología correspondiente a su sexo biológico. Ano permeable.\n' +
    'EXTREMIDADES Y NEURO: Maniobras de Ortolani y Barlow negativas. Reflejos arcaicos presentes (moro, prensión palmar/plantar, búsqueda y succión vigorosa).',
} as const;

export function generatePrescriptionTable(items?: PrescriptionTableItem[] | null): string {
  const header =
    '| Medicamento | Dosis / Vía | Frecuencia | Duración | Indicaciones |\n| :--- | :--- | :--- | :--- | :--- |';
  if (!items || items.length === 0) {
    return `${header}\n| [Medicamento] | [Dosis] | Cada [X] hrs | [Y] días | [Indicaciones especiales] |`;
  }
  const rows = items
    .filter((it) => it && (it.medicamento || it.indicacion))
    .map((it) => {
      const med = (it.medicamento || '-').replace(/\|/g, '/').replace(/\n/g, ' ');
      const dosis = (it.dosis || it.via || '-').replace(/\|/g, '/');
      const frec = (it.frecuencia || '-').replace(/\|/g, '/');
      const dur = (it.duracion || '-').replace(/\|/g, '/');
      const ind = (it.indicacion || '-').replace(/\|/g, '/').replace(/\n/g, ' ');
      return `| ${med} | ${dosis} | ${frec} | ${dur} | ${ind} |`;
    });
  return `${header}\n${rows.join('\n')}`;
}

export function appendClinicalBlock(current: string, block: string): string {
  const base = (current || '').trim();
  if (!base) return block;
  if (base.includes(block)) return current;
  return `${base}\n\n${block}`;
}
