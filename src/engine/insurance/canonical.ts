/**
 * Registro de campos canónicos (extensible) — SIN getters ni lógica de producto.
 * Cada producto (MediSwift, AcheSwift) llena un CanonicalContext solo con claves 'active'.
 *
 * Contrato: agregar claves es ADITIVO (no invalida mapas guardados). Renombrar o quitar
 * claves exige subir CANONICAL_CATALOG_VERSION mayor y migrar. Las claves heredadas
 * (v1 de MediSwift: HcSourceKey) conservan su nombre para no romper fieldMap guardados.
 */

export type CanonicalStatus = 'active' | 'standby';
export type CanonicalType = 'text' | 'multiline' | 'mark' | 'datePart' | 'date';

export interface CanonicalField {
  key: string;
  label: string;
  group: string;
  type: CanonicalType;
  synonyms?: string[];
  status: CanonicalStatus;
  /** Clave heredada de la v1 de MediSwift (HcSourceKey). */
  legacy?: boolean;
}

const REGISTRY = new Map<string, CanonicalField>();

export function registerCanonicalField(f: CanonicalField): void {
  REGISTRY.set(f.key, { ...f, synonyms: f.synonyms ? [...f.synonyms] : undefined });
}

export function registerCanonicalFields(list: CanonicalField[]): void {
  list.forEach(registerCanonicalField);
}

export function getCanonicalField(key: string): CanonicalField | undefined {
  return REGISTRY.get(key);
}

export function isActiveKey(key: string): boolean {
  return REGISTRY.get(key)?.status === 'active';
}

export function isKnownKey(key: string): boolean {
  return REGISTRY.has(key);
}

export function listCanonicalFields(opts: { includeStandby?: boolean } = {}): CanonicalField[] {
  const all = Array.from(REGISTRY.values());
  return opts.includeStandby ? all : all.filter((f) => f.status === 'active');
}

export function listCanonicalGroups(): string[] {
  return Array.from(new Set(listCanonicalFields().map((f) => f.group)));
}

/** Cambia el estado de una clave (p. ej. activar campos de póliza en standby). */
export function setCanonicalStatus(key: string, status: CanonicalStatus): boolean {
  const f = REGISTRY.get(key);
  if (!f) return false;
  REGISTRY.set(key, { ...f, status });
  return true;
}

const L = (key: string, label: string, group: string, type: CanonicalType, synonyms: string[] = []): CanonicalField => ({
  key, label, group, type, synonyms, status: 'active', legacy: true,
});
const N = (key: string, label: string, group: string, type: CanonicalType, synonyms: string[] = []): CanonicalField => ({
  key, label, group, type, synonyms, status: 'active',
});

/** Claves heredadas de la v1 (mismos nombres que HcSourceKey). */
const LEGACY_KEYS: CanonicalField[] = [
  L('nombre', 'Nombre completo del paciente', 'Paciente', 'text', ['nombre del paciente', 'nombre completo', 'paciente']),
  L('edad', 'Edad', 'Paciente', 'text', ['edad']),
  L('sexo', 'Sexo (texto M/F)', 'Paciente', 'text', ['sexo', 'genero']),
  L('sexoM', 'Marca sexo masculino (X)', 'Paciente', 'mark', ['masculino', 'sexo m', 'hombre']),
  L('sexoF', 'Marca sexo femenino (X)', 'Paciente', 'mark', ['femenino', 'sexo f', 'mujer']),
  L('siniestro', 'N° de siniestro', 'Siniestro', 'text', ['siniestro', 'no siniestro', 'numero de siniestro']),
  L('poliza', 'N° de póliza', 'Siniestro', 'text', ['poliza', 'no poliza', 'numero de poliza']),
  L('folio', 'Folio / ID', 'Siniestro', 'text', ['folio', 'expediente']),
  L('fechaHoyDd', 'Hoy — día', 'Fechas', 'datePart', ['fecha de emision dia', 'fecha emision dd']),
  L('fechaHoyMm', 'Hoy — mes', 'Fechas', 'datePart', ['fecha de emision mes']),
  L('fechaHoyYyyy', 'Hoy — año', 'Fechas', 'datePart', ['fecha de emision anio']),
  L('fechaIngresoDd', 'Ingreso / atención — día', 'Fechas', 'datePart', ['fecha de atencion dia']),
  L('fechaIngresoMm', 'Ingreso / atención — mes', 'Fechas', 'datePart', ['fecha de atencion mes']),
  L('fechaIngresoYyyy', 'Ingreso / atención — año', 'Fechas', 'datePart', ['fecha de atencion anio']),
  L('fechaNacimientoDd', 'Nacimiento — día', 'Fechas', 'datePart', ['fecha de nacimiento dia']),
  L('fechaNacimientoMm', 'Nacimiento — mes', 'Fechas', 'datePart', ['fecha de nacimiento mes']),
  L('fechaNacimientoYyyy', 'Nacimiento — año', 'Fechas', 'datePart', ['fecha de nacimiento anio']),
  L('motivoConsulta', 'Motivo de consulta', 'Historia clínica', 'multiline', ['causas de atencion', 'motivo de consulta', 'motivo de atencion']),
  L('padecimientoActual', 'Padecimiento actual', 'Historia clínica', 'multiline', ['padecimiento actual', 'padecimiento']),
  L('tratamientoPlan', 'Tratamiento e indicaciones', 'Historia clínica', 'multiline', ['tratamiento', 'plan de manejo', 'plan de tratamiento']),
  L('diagnostico', 'Diagnóstico', 'Historia clínica', 'multiline', ['diagnostico', 'impresion diagnostica']),
  L('codigoCie10', 'Código CIE-10', 'Historia clínica', 'text', ['cie 10', 'cie10', 'codigo cie']),
  L('diagnosticoCie', 'Diagnóstico + CIE-10', 'Historia clínica', 'multiline', ['diagnostico cie']),
  L('pronostico', 'Pronóstico / complicaciones', 'Historia clínica', 'multiline', ['pronostico', 'complicaciones']),
  L('estudiosAuxiliares', 'Estudios auxiliares', 'Historia clínica', 'multiline', ['estudios de laboratorio y gabinete', 'estudios auxiliares', 'estudios']),
  L('exploracionFisica', 'Exploración física', 'Historia clínica', 'multiline', ['exploracion fisica']),
  L('antecedentesPersonalesPatologicos', 'Antecedentes personales patológicos', 'Historia clínica', 'multiline', ['antecedentes personales patologicos', 'antecedentes patologicos']),
  L('antecedentesPersonalesNoPatologicos', 'Antecedentes personales no patológicos', 'Historia clínica', 'multiline', ['antecedentes personales no patologicos', 'no patologicos']),
  L('antecedentesHeredofamiliares', 'Antecedentes heredo-familiares', 'Historia clínica', 'multiline', ['heredofamiliares', 'heredo familiares']),
  L('antecedentesGinecoObstetricos', 'Antecedentes gineco-obstétricos', 'Historia clínica', 'multiline', ['gineco obstetricos', 'ginecoobstetricos']),
  L('alergias', 'Alergias', 'Historia clínica', 'multiline', ['alergias']),
  L('interrogatorioAparatosSistemas', 'Interrogatorio por aparatos y sistemas', 'Historia clínica', 'multiline', ['aparatos y sistemas']),
  L('antecedentesResumen', 'Antecedentes combinados (APP|APNP|AHF)', 'Historia clínica', 'multiline'),
  L('resumenMedico', 'Resumen médico (motivo + padecimiento + EF + estudios)', 'Historia clínica', 'multiline', ['resumen medico']),
  L('signosVitales', 'Signos vitales', 'Historia clínica', 'text', ['signos vitales']),
  L('medicoNombre', 'Médico — nombre', 'Médico / hospital', 'text', ['nombre del medico', 'medico tratante', 'firma del medico']),
  L('medicoCedula', 'Médico — cédula', 'Médico / hospital', 'text', ['cedula', 'codigo profesional', 'cedula profesional']),
  L('medicoEspecialidad', 'Médico — especialidad', 'Médico / hospital', 'text', ['especialidad']),
  L('medicoEmail', 'Médico — correo', 'Médico / hospital', 'text', ['email', 'correo']),
  L('medicoTelefono', 'Médico — teléfono', 'Médico / hospital', 'text', ['telefono', 'telefonos']),
  L('hospital', 'Nombre del hospital', 'Médico / hospital', 'text', ['nombre del hospital', 'hospital', 'lugar de atencion']),
  L('lugar', 'Lugar (ciudad del hospital)', 'Médico / hospital', 'text', ['ciudad', 'lugar o ciudad de emision']),
  L('lugarFecha', 'Lugar y fecha', 'Médico / hospital', 'text', ['lugar y fecha']),
  L('marcaX', 'Marca fija «X»', 'Otros', 'mark'),
];

/** Claves NUEVAS del Hito A (corrigen defectos del mapeo v1 y cubren casillas sin mapear). */
const NEW_KEYS: CanonicalField[] = [
  N('apellidos', 'Apellidos del paciente (paterno + materno)', 'Paciente', 'text', ['apellidos del paciente', 'apellidos']),
  N('nombres', 'Nombre(s) del paciente', 'Paciente', 'text', ['nombre del paciente', 'nombres', 'nombre s']),
  N('residenciaPaciente', 'Lugar de residencia del paciente', 'Paciente', 'text', ['lugar de residencia', 'domicilio del paciente', 'residencia']),
  N('reporte', 'N° de reporte', 'Siniestro', 'text', ['reporte', 'no de reporte', 'numero de reporte']),
  N('inciso', 'N° de inciso', 'Siniestro', 'text', ['inciso', 'no de inciso']),
  N('fechaOcurridoDd', 'Fecha del siniestro — día', 'Fechas', 'datePart', ['fecha de ocurrido el siniestro dia', 'fecha del evento dia']),
  N('fechaOcurridoMm', 'Fecha del siniestro — mes', 'Fechas', 'datePart', ['fecha de ocurrido el siniestro mes']),
  N('fechaOcurridoYyyy', 'Fecha del siniestro — año', 'Fechas', 'datePart', ['fecha de ocurrido el siniestro anio']),
  N('fechaInicioDd', 'Inicio del padecimiento — día', 'Fechas', 'datePart', ['fecha de inicio dia']),
  N('fechaInicioMm', 'Inicio del padecimiento — mes', 'Fechas', 'datePart', ['fecha de inicio mes']),
  N('fechaInicioYyyy', 'Inicio del padecimiento — año', 'Fechas', 'datePart', ['fecha de inicio anio']),
  N('fechaInicio', 'Inicio del padecimiento (dd/mm/aaaa)', 'Fechas', 'text', ['fecha de inicio', 'inicio del padecimiento']),
  N('cinematicaColision', 'Cinemática: colisión (X)', 'Siniestro', 'mark', ['colision']),
  N('cinematicaAtropello', 'Cinemática: atropello (X)', 'Siniestro', 'mark', ['atropello', 'atropellamiento']),
  N('cinematicaVolcadura', 'Cinemática: volcadura (X)', 'Siniestro', 'mark', ['volcadura']),
  N('cinematicaCaida', 'Cinemática: caída (X)', 'Siniestro', 'mark', ['caida']),
  N('cinematicaRobo', 'Cinemática: robo con violencia (X)', 'Siniestro', 'mark', ['robo con violencia', 'robo']),
  N('cinematicaOtro', 'Cinemática: otro (X)', 'Siniestro', 'mark', ['cinematica otro']),
  N('planMedico', 'Plan de manejo: médico (X)', 'Plan', 'mark', ['plan medico']),
  N('planHospitalario', 'Plan de manejo: hospitalario (X)', 'Plan', 'mark', ['hospitalario']),
  N('planQuirurgico', 'Plan de manejo: quirúrgico (X)', 'Plan', 'mark', ['quirurgico']),
  N('tipoPadecimientoCongenito', 'Padecimiento congénito (X)', 'Siniestro', 'mark', ['congenito']),
  N('tipoPadecimientoAdquirido', 'Padecimiento adquirido (X)', 'Siniestro', 'mark', ['adquirido']),
  N('tipoPadecimientoAgudo', 'Padecimiento agudo (X)', 'Siniestro', 'mark', ['agudo']),
  N('tipoPadecimientoCronico', 'Padecimiento crónico (X)', 'Siniestro', 'mark', ['cronico']),
  N('relacionadoOtroSi', 'Relacionado con otro padecimiento: Sí (X)', 'Siniestro', 'mark', ['relacionado si']),
  N('relacionadoOtroNo', 'Relacionado con otro padecimiento: No (X)', 'Siniestro', 'mark', ['relacionado no']),
  N('referidoPor', 'Referido por otro médico', 'Siniestro', 'text', ['referido por otro medico', 'referido']),
  N('antecedentesPatologicosLinea', 'Antecedentes patológicos (resumen: solo positivos, o "Negado")', 'Historia clínica', 'multiline', ['app resumen']),
  N('antecedentesNoPatologicosResumen', 'Antecedentes no patológicos (resumen)', 'Historia clínica', 'multiline'),
  N('antecedentesGinecoObstetricosResumen', 'Antecedentes gineco-obstétricos (G/P/C/A)', 'Historia clínica', 'multiline'),
  N('resumenNarrativo', 'Resumen médico narrativo (prosa AcheSwift)', 'Historia clínica', 'multiline', ['resumen narrativo', 'resumen clinico']),
  N('antecedentesPerinatales', 'Antecedentes perinatales (pediatría)', 'Historia clínica', 'multiline', ['antecedentes perinatales', 'perinatales']),
  N('signosYSintomas', 'Signos vitales + padecimiento + exploración', 'Historia clínica', 'multiline', ['signos y sintomas']),
  N('hospitalDireccion', 'Dirección del hospital', 'Médico / hospital', 'text', ['direccion', 'domicilio del hospital']),
  N('medicoRfc', 'Médico — RFC', 'Médico / hospital', 'text', ['rfc', 'r f c']),
  N('medicoCelular', 'Médico — celular', 'Médico / hospital', 'text', ['celular']),
  // — Chubb pág. 2: tratamiento, incapacidad y hospitalización (Hito A, propuesta aprobada 2 oct) —
  N('codigoCpt', 'Código CPT-4', 'Tratamiento', 'text', ['codigo cpt 4', 'cpt']),
  N('tratamientoInicioDd', 'Inicio de tratamiento — día', 'Tratamiento', 'datePart', ['fecha de inicio tratamiento dia']),
  N('tratamientoInicioMm', 'Inicio de tratamiento — mes', 'Tratamiento', 'datePart', ['fecha de inicio tratamiento mes']),
  N('tratamientoInicioYyyy', 'Inicio de tratamiento — año', 'Tratamiento', 'datePart', ['fecha de inicio tratamiento anio']),
  N('incapacidadTemporal', 'Incapacidad temporal (X)', 'Incapacidad', 'mark', ['temporal']),
  N('incapacidadPermanente', 'Incapacidad permanente (X)', 'Incapacidad', 'mark', ['permanente']),
  N('incapacidadInicioDd', 'Incapacidad: inicio — día', 'Incapacidad', 'datePart'),
  N('incapacidadInicioMm', 'Incapacidad: inicio — mes', 'Incapacidad', 'datePart'),
  N('incapacidadInicioYyyy', 'Incapacidad: inicio — año', 'Incapacidad', 'datePart'),
  N('incapacidadTerminoDd', 'Incapacidad: término — día', 'Incapacidad', 'datePart'),
  N('incapacidadTerminoMm', 'Incapacidad: término — mes', 'Incapacidad', 'datePart'),
  N('incapacidadTerminoYyyy', 'Incapacidad: término — año', 'Incapacidad', 'datePart'),
  N('terapiasInicioDd', 'Inicio de terapias de rehabilitación — día', 'Incapacidad', 'datePart'),
  N('terapiasInicioMm', 'Inicio de terapias de rehabilitación — mes', 'Incapacidad', 'datePart'),
  N('terapiasInicioYyyy', 'Inicio de terapias de rehabilitación — año', 'Incapacidad', 'datePart'),
  N('hospIngresoDd', 'Hospitalización: ingreso — día', 'Hospitalización', 'datePart'),
  N('hospIngresoMm', 'Hospitalización: ingreso — mes', 'Hospitalización', 'datePart'),
  N('hospIngresoYyyy', 'Hospitalización: ingreso — año', 'Hospitalización', 'datePart'),
  N('hospIngresoHora', 'Hospitalización: hora de ingreso', 'Hospitalización', 'text'),
  N('hospIngresoMin', 'Hospitalización: minuto de ingreso', 'Hospitalización', 'text'),
  N('hospEgresoDd', 'Hospitalización: egreso — día', 'Hospitalización', 'datePart'),
  N('hospEgresoMm', 'Hospitalización: egreso — mes', 'Hospitalización', 'datePart'),
  N('hospEgresoYyyy', 'Hospitalización: egreso — año', 'Hospitalización', 'datePart'),
  N('hospEgresoHora', 'Hospitalización: hora de egreso', 'Hospitalización', 'text'),
  N('hospEgresoMin', 'Hospitalización: minuto de egreso', 'Hospitalización', 'text'),
  // — Chubb 2026 (1 hoja, 71 campos) —
  N('ocupacion', 'Ocupación del paciente', 'Paciente', 'text', ['ocupacion', 'profesion', 'oficio']),
  N('causaAtencionEmbarazo', 'Causa de atención: embarazo (X)', 'Siniestro', 'mark', ['causa embarazo']),
  N('causaAtencionEnfermedad', 'Causa de atención: enfermedad (X)', 'Siniestro', 'mark', ['causa enfermedad']),
  N('causaAtencionAccidente', 'Causa de atención: accidente (X)', 'Siniestro', 'mark', ['causa accidente']),
  N('referidoSi', 'Referido por otro médico: Sí (X)', 'Siniestro', 'mark', ['referido si']),
  N('referidoNo', 'Referido por otro médico: No (X)', 'Siniestro', 'mark', ['referido no']),
  N('referidoCual', 'Referido por otro médico: cuál', 'Siniestro', 'text', ['referido cual']),
  N('relacionadoOtroCual', 'Relacionado con otro padecimiento: cuál', 'Siniestro', 'text', ['relacionado cual']),
  N('fechaDiagnosticoDd', 'Fecha de diagnóstico — día', 'Fechas', 'datePart', ['dx dia']),
  N('fechaDiagnosticoMm', 'Fecha de diagnóstico — mes', 'Fechas', 'datePart', ['dx mes']),
  N('fechaDiagnosticoYyyy', 'Fecha de diagnóstico — año', 'Fechas', 'datePart', ['dx anio']),
  N('complicaciones', 'Complicaciones', 'Historia clínica', 'multiline', ['complicaciones']),
];

/**
 * Datos de póliza EN STANDBY (decisión de Jose): reservados, no se capturan ni aparecen
 * en el editor ni se sugieren. Para activarlos: setCanonicalStatus(key,'active') + getter
 * en el adaptador de cada producto + captura (camposExtra de la aseguradora).
 */
export const STANDBY_POLICY_KEYS = [
  'seguro.titular', 'seguro.parentesco', 'seguro.certificado',
  'seguro.vigencia_desde', 'seguro.vigencia_hasta',
  'seguro.deducible', 'seguro.coaseguro', 'seguro.autorizacion',
] as const;

const STANDBY: CanonicalField[] = STANDBY_POLICY_KEYS.map((key) => ({
  key,
  label: key.replace('seguro.', 'Póliza: ').replace(/_/g, ' '),
  group: 'seguro.poliza',
  type: 'text',
  synonyms: [key.replace('seguro.', '').replace(/_/g, ' ')],
  status: 'standby',
}));

registerCanonicalFields([...LEGACY_KEYS, ...NEW_KEYS, ...STANDBY]);
