import type { FormatField } from '../schema.ts';
import { bind, DROP_PH, MARK } from './helpers.ts';

/**
 * PEMEX — informe médico AMHI (public/pdfs/pemex_informe.pdf, 3 páginas, 79 campos).
 * Basado en formato oficial AMHI para derechohabientes de PEMEX.
 *
 * Mapeo canónico desde la Historia Clínica (HC NOM-004 / AcheSwift):
 *  - Página 1: Clave de afiliación, tipo de derechohabiente (titular/cónyuge/hijos/padres),
 *    domicilio y teléfono, fecha, nombre, edad, sexo (M/F), causas de atención (ambulancia,
 *    tx médico, cirugías, oxígeno, accidente), referido, familiar responsable y teléfono,
 *    solicitud de ambulancias (origen/destino) y antecedentes (APP, APNP, GO, Perinatales).
 *  - Página 2: Principales signos y síntomas con fecha de inicio, diagnóstico con código CIE-10
 *    y fecha de inicio, tipo de padecimiento (congénito/adquirido/agudo/crónico), relación con otro
 *    padecimiento y exploración física con estudios auxiliares.
 *  - Página 3: Tratamiento / procedimiento con código CPT-4, tratamiento con oxígeno, complicaciones,
 *    observaciones, datos del médico tratante (hospital, ciudad, tipo de estancia, fechas ingreso/egreso,
 *    nombre, especialidad, RFC, cédulas, teléfono, celular, email, num proveedor), material quirúrgico,
 *    insumos de oxigenoterapia y firmas.
 */
export const PEMEX_INFORME_FIELDS: FormatField[] = [
  // ————— PÁGINA 1: DATOS DEL DERECHOHABIENTE E HISTORIA CLÍNICA —————
  bind('clave_afiliacion', 'claveAfiliacion'),
  bind('derechohabiente_titular', 'derechohabienteTitular', MARK),
  bind('derechohabiente_conyuge', 'derechohabienteConyuge', MARK),
  bind('derechohabiente_hijos', 'derechohabienteHijos', MARK),
  bind('derechohabiente_padres', 'derechohabientePadres', MARK),
  bind('domicilio_telefono', 'domicilioTelefono'),
  bind('fecha_dia', 'fechaHoyDd', { kind: 'datePart', onEmpty: 'clear' }),
  bind('fecha_mes', 'fechaHoyMm', { kind: 'datePart', onEmpty: 'clear' }),
  bind('fecha_anio', 'fechaHoyYyyy', { kind: 'datePart', onEmpty: 'clear' }),

  bind('nombre_paciente', 'nombre'),
  bind('edad', 'edad'),
  bind('sexo_masculino', 'sexoM', MARK),
  bind('sexo_femenino', 'sexoF', MARK),

  // Causa de atención
  bind('causa_ambulancia', 'causaAmbulancia', MARK),
  bind('causa_tx_medico', 'causaTxMedico', MARK),
  bind('causa_cirugia_programada', 'causaCirugiaProgramada', MARK),
  bind('causa_cirugia_urgencia', 'causaCirugiaUrgencia', MARK),
  bind('causa_oxigeno', 'causaOxigeno', MARK),
  bind('causa_accidente', 'causaAccidente', MARK),

  // Referencia
  bind('referido_si', 'relacionadoOtroSi', MARK),
  bind('referido_no', 'relacionadoOtroNo', MARK),
  bind('referido_unidad', 'referidoPor', { onEmpty: 'clear' }),

  // Familiar
  bind('familiar_responsable', 'familiarResponsable', { onEmpty: 'clear' }),
  bind('familiar_telefono', 'familiarTelefono', { onEmpty: 'clear' }),

  // Ambulancias
  bind('ambulancia_origen', 'ambulanciaOrigen', { onEmpty: 'clear' }),
  bind('ambulancia_destino', 'ambulanciaDestino', { onEmpty: 'clear' }),

  // Historia Clínica
  bind('antecedentes_patologicos', 'antecedentesPatologicosLinea', { kind: 'multiline', transforms: [DROP_PH] }),
  bind('antecedentes_no_patologicos', 'antecedentesNoPatologicosResumen', { kind: 'multiline' }),
  bind('antecedentes_gineco_obstetricos', 'antecedentesGinecoObstetricosResumen', { kind: 'multiline' }),
  bind('antecedentes_perinatales', 'antecedentesPerinatales', { kind: 'multiline' }),

  // ————— PÁGINA 2: PADECIMIENTO ACTUAL —————
  bind('signos_sintomas', 'signosYSintomas', { kind: 'multiline' }),
  bind('inicio_sintomas_dia', 'fechaInicioDd', { kind: 'datePart', onEmpty: 'clear' }),
  bind('inicio_sintomas_mes', 'fechaInicioMm', { kind: 'datePart', onEmpty: 'clear' }),
  bind('inicio_sintomas_anio', 'fechaInicioYyyy', { kind: 'datePart', onEmpty: 'clear' }),

  bind('codigo_cie10', 'codigoCie10'),
  bind('diagnostico', 'diagnostico', { kind: 'multiline', transforms: [DROP_PH, { op: 'singleLine' }] }),
  bind('inicio_dx_dia', 'fechaInicioDd', { kind: 'datePart', onEmpty: 'clear' }),
  bind('inicio_dx_mes', 'fechaInicioMm', { kind: 'datePart', onEmpty: 'clear' }),
  bind('inicio_dx_anio', 'fechaInicioYyyy', { kind: 'datePart', onEmpty: 'clear' }),

  bind('tipo_congenito', 'tipoPadecimientoCongenito', MARK),
  bind('tipo_adquirido', 'tipoPadecimientoAdquirido', MARK),
  bind('tipo_agudo', 'tipoPadecimientoAgudo', MARK),
  bind('tipo_cronico', 'tipoPadecimientoCronico', MARK),

  bind('relacionado_otro_si', 'relacionadoOtroSi', MARK),
  bind('relacionado_otro_no', 'relacionadoOtroNo', MARK),
  bind('relacionado_otro_cual', 'relacionadoOtroCual', { onEmpty: 'clear' }),

  bind('exploracion_estudios', 'exploracionEstudios', { kind: 'multiline' }),

  // ————— PÁGINA 3: TRATAMIENTO Y DATOS DEL MÉDICO —————
  bind('codigo_cpt4', 'codigoCpt', { onEmpty: 'clear' }),
  bind('descripcion_procedimiento', 'tratamientoPlan', { kind: 'multiline' }),
  bind('tratamiento_oxigeno', 'tratamientoOxigeno', { kind: 'multiline', onEmpty: 'clear' }),

  bind('complicaciones_si', 'complicacionesSi', MARK),
  bind('complicaciones_no', 'complicacionesNo', MARK),
  bind('descripcion_complicaciones', 'descripcionComplicaciones', { kind: 'multiline', onEmpty: 'clear' }),
  bind('observaciones', 'observaciones', { kind: 'multiline', onEmpty: 'clear' }),

  // Hospital
  bind('nombre_hospital', 'hospital'),
  bind('ciudad_hospital', 'lugar'),

  // Tipo de estancia
  bind('estancia_urgencia', 'estanciaUrgencia', MARK),
  bind('estancia_hospitalaria', 'estanciaHospitalaria', MARK),
  bind('estancia_ambulatoria', 'estanciaAmbulatoria', MARK),

  // Fechas ingreso / egreso
  bind('ingreso_dia', 'hospIngresoDd', { kind: 'datePart', onEmpty: 'clear' }),
  bind('ingreso_mes', 'hospIngresoMm', { kind: 'datePart', onEmpty: 'clear' }),
  bind('ingreso_anio', 'hospIngresoYyyy', { kind: 'datePart', onEmpty: 'clear' }),
  bind('egreso_dia', 'hospEgresoDd', { kind: 'datePart', onEmpty: 'clear' }),
  bind('egreso_mes', 'hospEgresoMm', { kind: 'datePart', onEmpty: 'clear' }),
  bind('egreso_anio', 'hospEgresoYyyy', { kind: 'datePart', onEmpty: 'clear' }),

  // Médico tratante
  bind('medico_nombre', 'medicoNombre'),
  bind('medico_telefono', 'medicoTelefono'),
  bind('medico_especialidad', 'medicoEspecialidad'),
  bind('medico_rfc', 'medicoRfc'),
  bind('medico_celular', 'medicoCelular'),
  bind('medico_cedula', 'medicoCedula'),
  bind('medico_cedula_especialidad', 'medicoCedulaEspecialidad', { onEmpty: 'clear' }),
  bind('medico_num_proveedor', 'medicoProveedor', { onEmpty: 'clear' }),
  bind('medico_email', 'medicoEmail'),

  // Quirúrgico y oxigenoterapia
  bind('material_quirurgico', 'materialQuirurgico', { kind: 'multiline', onEmpty: 'clear' }),
  bind('insumos_oxigenoterapia', 'insumosOxigenoterapia', { kind: 'multiline', onEmpty: 'clear' }),

  // Cierre y firmas
  bind('nombre_paciente_firma', 'nombre'),
  bind('nombre_medico_firma', 'medicoNombre'),
  bind('lugar_fecha', 'lugarFecha'),
];
