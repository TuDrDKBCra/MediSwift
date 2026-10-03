/**
 * Paciente y médico FICTICIOS: vista previa del editor de mapeo y pruebas del motor de aseguradoras.
 * Ningún dato real. Los valores centinela (ZZ-…) sirven para verificar
 * que nunca viajan a la IA.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- fixture ficticio parcial
export const SAMPLE_PATIENT: any = {
  id: 'pat-golden-0000123456',
  nombre: 'María Fernanda de la Cruz Pérez López',
  primerNombre: 'María',
  segundoNombre: 'Fernanda',
  apellidoPaterno: 'de la Cruz',
  apellidoMaterno: 'Pérez López',
  edad: 34,
  sexo: 'F',
  fechaNacimiento: '1992-03-14',
  fechaIngreso: '2026-09-28',
  horaRecepcion: '14:35',
  aseguradora: 'Quálitas',
  siniestro: 'SIN-2026-0099',
  poliza: 'POL-778899',
  mecanismo: 'Colisión vehicular',
  diagnostico: 'Contusión de hombro derecho',
  signosVitales: { ta: '120/80', fc: '78', fr: '18', temp: '36.5', glucosa: '', satO2: '98', notasTriage: '' },
  receta: [{ medicamento: 'Naproxeno 500 mg', indicacion: 'Cada 12 h por 5 días' }],
  historiaClinicaNom004: {
    motivoConsulta: 'Dolor en hombro derecho posterior a colisión',
    padecimientoActual: 'Refiere colisión vehicular hace 2 horas con dolor y limitación funcional del hombro derecho.',
    exploracionFisica: 'Hombro derecho con dolor a la palpación y movilidad limitada. Sin deformidad.',
    estudiosAuxiliares: 'Rx hombro derecho sin fracturas.',
    interrogatorioAparatosSistemas: 'Sin otros síntomas.',
    antecedentesPersonalesPatologicos: 'Niega enfermedades crónicas. Apendicectomía 2015.',
    antecedentesPersonalesNoPatologicos: 'Tabaquismo negado.',
    antecedentesHeredofamiliares: 'Madre con hipertensión.',
    antecedentesGinecoObstetricos: 'G:1 P:1 C:0 A:0',
    alergias: 'Negadas',
    diagnostico: 'Contusión de hombro derecho',
    codigoCie10: 'S40.0',
    pronostico: 'Bueno para la función',
    tratamientoPlan: 'Analgésicos, inmovilización con cabestrillo y control en 7 días.',
    siniestro: {
      nSiniestro: 'SIN-2026-0099',
      nPoliza: 'POL-778899',
      nReporte: 'REP-445566',
      nInciso: '001',
      fechaOcurrido: '2026-09-28',
      cinematica: 'Colisión',
      planTipo: 'medico',
      tipoPadecimiento: 'agudo',
      referido: 'No',
      relacionadoOtro: 'No',
    },
    demograficos: { direccion: 'Col. Centro, Mexicali, B.C.' },
  },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- fixture ficticio parcial
export const SAMPLE_PROFILE: any = {
  uid: 'u-golden',
  nombre: 'Dra. Prueba Ficticia',
  staffNombre: 'Dra. Prueba Ficticia',
  cedulaProfesional: '0000000',
  especialidad: 'Medicina de Urgencias',
  email: 'prueba@example.invalid',
  telefono: '6860000000',
};

/** Paciente con huecos: sin materno, sin nacimiento, sin HC. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- fixture ficticio parcial
export const SPARSE_SAMPLE_PATIENT: any = {
  id: 'pat-sparse-1',
  nombre: 'Juan Soto',
  edad: 50,
  sexo: 'M',
  fechaIngreso: '2026-10-01',
};
