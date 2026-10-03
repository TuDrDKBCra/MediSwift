import type { FormatField } from '../schema.ts';
import { bind, DROP_PH, MARK } from './helpers.ts';

/**
 * Quálitas — informe médico (public/pdfs/qualitas_informe.pdf, 42 campos Text113–Text154).
 * Geometría verificada con las coordenadas de los widgets (y orden del formulario):
 *  Text113 reporte · 114 siniestro · 115 póliza · 116 inciso   (4 cajas en una fila)
 *  Text121-123 FECHA DE OCURRIDO · 124-126 FECHA DE EMISIÓN · 127-129 FECHA DE ATENCIÓN
 *  Text132-137 cinemática (colisión, atropello, volcadura, caída, robo, otro)
 *  Text141-143 plan: médico / hospitalario / quirúrgico
 * CORRECCIONES vs mapa v1 de MediSwift (QUALITAS_FIELD_MAP):
 *  - siniestro/póliza estaban corridos una caja; folio caía en la caja de inciso.
 *  - la fila de fechas llevaba hoy/ingreso/NACIMIENTO; ahora ocurrido/emisión/atención.
 *  - Text132 y Text141 se marcaban siempre con «X» (colisión para todos); ahora dependen del dato.
 *  - Text138 mezclaba APP|APNP|AHF; la caja es de antecedentes patológicos.
 *  - Text139 duplicaba los signos vitales.
 */
export const QUALITAS_INFORME_FIELDS: FormatField[] = [
  bind('Text113', 'reporte'),
  bind('Text114', 'siniestro'),
  bind('Text115', 'poliza'),
  bind('Text116', 'inciso'),
  bind('Text117', 'nombre'),
  bind('Text118', 'edad'),
  bind('Text119', 'sexoM', MARK),
  bind('Text120', 'sexoF', MARK),
  bind('Text121', 'fechaOcurridoDd', { onEmpty: 'clear', kind: 'datePart', fontSize: 11 }),
  bind('Text122', 'fechaOcurridoMm', { onEmpty: 'clear', kind: 'datePart', fontSize: 11 }),
  bind('Text123', 'fechaOcurridoYyyy', { onEmpty: 'clear', kind: 'datePart', fontSize: 11 }),
  bind('Text124', 'fechaHoyDd', { onEmpty: 'clear', kind: 'datePart', fontSize: 11 }),
  bind('Text125', 'fechaHoyMm', { onEmpty: 'clear', kind: 'datePart', fontSize: 11 }),
  bind('Text126', 'fechaHoyYyyy', { onEmpty: 'clear', kind: 'datePart', fontSize: 11 }),
  bind('Text127', 'fechaIngresoDd', { onEmpty: 'clear', kind: 'datePart', fontSize: 11 }),
  bind('Text128', 'fechaIngresoMm', { onEmpty: 'clear', kind: 'datePart', fontSize: 11 }),
  bind('Text129', 'fechaIngresoYyyy', { onEmpty: 'clear', kind: 'datePart', fontSize: 11 }),
  bind('Text130', 'hospital'),
  bind('Text131', 'residenciaPaciente', { onEmpty: 'clear' }),
  bind('Text132', 'cinematicaColision', MARK),
  bind('Text133', 'cinematicaAtropello', MARK),
  bind('Text134', 'cinematicaVolcadura', MARK),
  bind('Text135', 'cinematicaCaida', MARK),
  bind('Text136', 'cinematicaRobo', MARK),
  bind('Text137', 'cinematicaOtro', MARK),
  bind('Text138', 'antecedentesPatologicosLinea', { transforms: [DROP_PH, { op: 'singleLine' }, { op: 'truncate', arg: 190 }] }),
  bind('Text139', 'resumenNarrativo', { kind: 'multiline', transforms: [DROP_PH], fontSize: 10.2 }),
  bind('Text140', 'diagnosticoCie', { kind: 'multiline', transforms: [DROP_PH], fontSize: 10.2 }),
  bind('Text141', 'planMedico', MARK),
  bind('Text142', 'planHospitalario', MARK),
  bind('Text143', 'planQuirurgico', MARK),
  bind('Text145', 'tratamientoPlan', { kind: 'multiline', fontSize: 10.2 }),
  bind('Text146', 'medicoNombre'),
  bind('Text147', 'medicoEspecialidad'),
  bind('Text148', 'medicoEmail'),
  bind('Text149', 'medicoTelefono', { note: 'Teléfono del médico (perfil)' }),
  bind('Text150', 'medicoCelular', { maxLen: 10, note: 'Propuesta: celular del médico (perfil / HC nativa)' }),
  bind('Text151', 'medicoCedula'),
  bind('Text152', 'lugarFecha'),
  bind('Text153', 'medicoNombre'),
  bind('Text154', 'nombre'),
];
