import type { FormatField } from '../schema.ts';
import { bind, DROP_PH } from './helpers.ts';

/**
 * Chubb — informe médico (public/pdfs/chubb_informe.pdf, 2 páginas, 64 campos).
 * CORRECCIONES vs mapa v1 de MediSwift (CHUBB_FIELD_MAP) y rellenador fijo:
 *  - «Apellidos» y «Nombre» llevaban el nombre completo (duplicado) → apellidos / nombres.
 *  - «Antecedentes Perinatales» llevaba los heredofamiliares → perinatales de pediatría.
 *  - «Signos y Síntomas» solo llevaba el padecimiento → signos vitales + padecimiento + exploración.
 *  - Casillas sin mapear ahora cubiertas: Congénito/Adquirido/Agudo/Crónico, Sí/No (relacionado),
 *    Referido por otro médico, Fecha de Inicio, Dirección del hospital, Teléfono/Celular/Email/RFC y Firma.
 *  - La fecha de inicio usa la fecha del siniestro y, si no hay, la de ingreso (antes: solo ingreso).
 * Página 2 (propuesta aprobada por Fabián, 2 oct 2026): Código CPT-4, fecha de inicio del tratamiento, incapacidad
 * (tipo, inicio, término, terapias) y hospitalización (ingreso/egreso con hora). Cada casilla se puede desactivar
 * desde el editor (`enabled:false`). Geometría: Día_5/Mes_5/Año_5 = inicio de incapacidad; Día_2.. = término;
 * Día_3.. = terapias; Día_6.. + Hora_1/Min_1 = ingreso; Día_4.. + Hora/Min = egreso.
 * Las fuentes (siniestro.incapacidad*, hospitalizaciones) están en `mediswiftContext`; sin dato la casilla queda vacía.
 */
export const CHUBB_INFORME_FIELDS: FormatField[] = [
  bind('Apellidos del Paciente', 'apellidos'),
  bind('Nombre del Paciente', 'nombres'),
  bind('Edad', 'edad'),
  bind('Sexo', 'sexo'),
  bind('Causas de Atención', 'motivoConsulta'),
  bind('Referido por otro Médico', 'referidoPor', { onEmpty: 'clear' }),
  bind('Antecedentes Personales Patológicos', 'antecedentesPatologicosLinea', { kind: 'multiline', transforms: [DROP_PH] }),
  bind('Antecedentes Personales no Patológicos', 'antecedentesNoPatologicosResumen', { kind: 'multiline' }),
  bind('Antecedentes Gineco-Obstétricos', 'antecedentesGinecoObstetricosResumen', { kind: 'multiline' }),
  bind('Antecedentes Perinatales', 'antecedentesPerinatales', { kind: 'multiline' }),
  bind('Signos y Síntomas', 'signosYSintomas', { kind: 'multiline' }),
  bind('Día', 'fechaInicioDd', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Mes', 'fechaInicioMm', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Año', 'fechaInicioYyyy', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Código CIE 10', 'codigoCie10'),
  bind('Diagnóstico', 'diagnostico', { transforms: [DROP_PH, { op: 'singleLine' }] }),
  bind('Fecha de Inicio', 'fechaInicio'),
  bind('Congénito', 'tipoPadecimientoCongenito', { kind: 'mark', onEmpty: 'clear' }),
  bind('Adquirido', 'tipoPadecimientoAdquirido', { kind: 'mark', onEmpty: 'clear' }),
  bind('Agudo', 'tipoPadecimientoAgudo', { kind: 'mark', onEmpty: 'clear' }),
  bind('Crónico', 'tipoPadecimientoCronico', { kind: 'mark', onEmpty: 'clear' }),
  bind('Sí', 'relacionadoOtroSi', { kind: 'mark', onEmpty: 'clear' }),
  bind('No', 'relacionadoOtroNo', { kind: 'mark', onEmpty: 'clear' }),
  bind('Text1', 'estudiosAuxiliares', { kind: 'multiline', fontSize: 9 }),
  bind('Tratamiento', 'tratamientoPlan', { transforms: [{ op: 'singleLine' }, { op: 'truncate', arg: 200 }] }),
  bind('Complicaciones', 'pronostico', { kind: 'multiline', note: 'Se mantiene pronóstico (el texto automático «Bueno» no sale)' }),
  bind('Nombre del Hospital', 'hospital'),
  bind('Dirección', 'hospitalDireccion'),
  bind('Apellido Paterno, Materno y Nombre', 'medicoNombre'),
  bind('Especialidad', 'medicoEspecialidad'),
  bind('RFC', 'medicoRfc'),
  bind('Teléfono', 'medicoTelefono'),
  bind('Celular', 'medicoCelular'),
  bind('Email', 'medicoEmail'),
  bind('Código Profesional', 'medicoCedula'),
  bind('Firma del médico tratante', 'medicoNombre'),
  bind('Lugar y Fecha', 'lugarFecha'),
  // — Página 2: propuestas nuevas (desactivables) —
  bind('Código CPT-4', 'codigoCpt', { note: 'Propuesta: HC nativa «cpt» / siniestro.cpt' }),
  bind('Día_1', 'tratamientoInicioDd', { kind: 'datePart', onEmpty: 'clear', note: 'Propuesta: inicio del tratamiento = fecha de atención' }),
  bind('Mes_1', 'tratamientoInicioMm', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Año_1', 'tratamientoInicioYyyy', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Temporal', 'incapacidadTemporal', { kind: 'mark', onEmpty: 'clear', note: 'Propuesta: solo si la HC registra incapacidad' }),
  bind('Permanente', 'incapacidadPermanente', { kind: 'mark', onEmpty: 'clear' }),
  bind('Día_5', 'incapacidadInicioDd', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Mes_5', 'incapacidadInicioMm', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Año_5', 'incapacidadInicioYyyy', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Día_2', 'incapacidadTerminoDd', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Mes_2', 'incapacidadTerminoMm', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Año_2', 'incapacidadTerminoYyyy', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Día_3', 'terapiasInicioDd', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Mes_3', 'terapiasInicioMm', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Año_3', 'terapiasInicioYyyy', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Día_6', 'hospIngresoDd', { kind: 'datePart', onEmpty: 'clear', note: 'Propuesta: solo si el paciente estuvo hospitalizado' }),
  bind('Mes_6', 'hospIngresoMm', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Año_6', 'hospIngresoYyyy', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Hora_1', 'hospIngresoHora', { onEmpty: 'clear' }),
  bind('Min_1', 'hospIngresoMin', { onEmpty: 'clear' }),
  bind('Día_4', 'hospEgresoDd', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Mes_4', 'hospEgresoMm', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Año_4', 'hospEgresoYyyy', { kind: 'datePart', onEmpty: 'clear' }),
  bind('Hora', 'hospEgresoHora', { onEmpty: 'clear' }),
  bind('Min', 'hospEgresoMin', { onEmpty: 'clear' }),
];
