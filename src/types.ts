import type { NotaMedicaNom004 } from './types/nom004';
import type { ClinicalEvent, Hospitalizacion } from './types/clinical';
import type { AltaMotivo } from './constants/clinicalWorkflow';
import type { MedicationLot } from './types/pharmacyLots';

export type { NotaMedicaNom004 };
export type { ClinicalEvent, Hospitalizacion };

export type PatientEstado =
  | 'Registrado'
  | 'Pendiente de autorización'
  | 'En toma de signos vitales'
  | 'En consulta'
  | 'En Consulta'
  | 'En espera de medicamentos'
  | 'En sala de espera'
  | 'Hospitalizado'
  | 'Ambulatorio'
  | 'Alta'
  | 'Espera Triage'
  | 'Espera Aseguradora';

export interface PatientDocumentScan {
  url: string;
  storagePath: string;
  fileName: string;
  contentType: string;
  uploadedAt: string;
}

export interface StructuredName {
  primerNombre: string;
  segundoNombre: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  nombres: string;
  nombreCompleto: string;
}

export interface Patient {
  id: string;
  /** Prefijo de folio hospitalario: MDCXLS (aseguradora) o MDCXLA (consulta privada). */
  folioPrefijo?: string;
  /** Número de serie del folio, p. ej. 0042. */
  folioNumero?: string;
  /** Médico o profesionista que atiende la consulta actual. */
  medicoAtencion?: string;
  /** Enfermería asignada al paciente (triage / signos / cuidados). */
  enfermeraAtencion?: string;
  primerNombre?: string;
  segundoNombre?: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  nombre: string;
  fechaIngreso: string;
  horaRecepcion?: string;
  prioridad: 'Rojo' | 'Naranja' | 'Amarillo' | 'Verde' | 'Azul';
  estado: PatientEstado;
  aseguradora: string;
  // Configuración del Portal de Pacientes (Autoservicio)
  portalAccessEnabled?: boolean;
  portalPin?: string;
  edad: number;
  fechaNacimiento?: string;
  sexo?: 'M' | 'F' | '';
  curp?: string;
  ocupacion?: string;
  estadoNacimiento?: string;
  identificacionScan?: PatientDocumentScan;
  paseMedicoScan?: PatientDocumentScan;
  poliza?: string;
  siniestro?: string;
  mecanismo?: string;
  especialidad?: string;
  procedimientosCie9?: Array<{ codigo: string; descripcion: string; categoria?: string }>;
  signosVitales?: SignosVitales;
  solicitudes?: Solicitudes;
  diagnostico?: string;
  notaMedica?: string;
  notaMedicaUpdatedAt?: string;
  historiaClinicaNom004?: NotaMedicaNom004;
  /** Marca del último autoguardado de la hoja nativa. El borrador local más nuevo gana. */
  hcAutosavedAt?: number;
  /** true cuando se capturó nota médica inicial / HC NOM-004. */
  historiaClinicaCompleta?: boolean;
  /** Atención ambulatoria: no exige nota de alta al egresar. */
  esAmbulatorio?: boolean;
  hospitalizado?: boolean;
  altaMotivo?: AltaMotivo;
  /** Asignación de cama hospitalaria y ubicación física */
  camaId?: string;
  camaLabel?: string;
  areaId?: string;
  habitacion?: string;
  fechaAsignacionCama?: string;
  /** Eventos del expediente digital (notas, solicitudes, altas). */
  eventosClinicos?: ClinicalEvent[];
  hospitalizaciones?: Hospitalizacion[];
  receta?: string | RecetaItem[];
  finanzas?: Finanzas;
  /** Bitácora NOM-024: quién consultó, editó, anuló o restauró. */
  bitacora?: AuditEntry[];
  /** Soft-delete y ciclo de vida sincronizado entre Swifts */
  anulado?: boolean;
  papelera?: boolean;
  deleted?: boolean;
  purgado?: boolean;
  purgedAt?: string;
  deletedAt?: string;
  rev?: number;
  anuladoAt?: string;
  anuladoPor?: string;
  anuladoMotivo?: string;
  /** Médico que firma la última nota clínica guardada. */
  notaFirma?: NotaFirma;
  /** true cuando la nota vigente está cerrada (NOM-004 5.10–5.11). */
  notaCerrada?: boolean;
  /**
   * Formulario completo de AcheSwift (no proyectar a HIS = no perder campos).
   * Fuente de verdad clínica junto con las proyecciones HIS.
   */
  acheSwift?: {
    data: Record<string, unknown>;
    rev: number;
    savedAt: string;
    source: 'ache-swift' | 'medi-swift' | 'import';
  };
  [key: string]: unknown;
}

export type AuditAction =
  | 'alta'
  | 'consulta'
  | 'edicion'
  | 'nota'
  | 'anulacion'
  | 'restauracion'
  | 'purga';

export interface AuditEntry {
  id: string;
  at: string;
  action: AuditAction;
  actorNombre: string;
  actorUid?: string;
  actorRol?: string;
  actorCedula?: string;
  detalle: string;
}

export interface NotaFirma {
  nombre: string;
  cedula?: string;
  at: string;
  uid?: string;
}

export interface RecetaItem {
  medicamento: string;
  indicacion: string;
  medId?: string;
  cantidad?: number;
  dosis?: string;
  via?: string;
  frecuencia?: string;
  duracion?: string;
}

export interface Med {
  id: string;
  /** Código interno o ATC / internacional del medicamento. */
  codigo: string;
  /** Código ATC opcional si se distingue del código de inventario. */
  codigoAtc?: string;
  nombre: string;
  presentacion: string;
  stock: number;
  unidad: string;
  categoria: string;
  lote?: string;
  lotes?: MedicationLot[];
  fechaCaducidad?: string;
  diasRestantes?: number;
  estadoSemaforo?: string;
  stockMinimo?: number;
  alertaStock?: string;
  ubicacion?: string;
  esControlado?: boolean;
  observaciones?: string;
  imagenUrl?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface Notification {
  text: string;
  type: 'success' | 'error' | 'warning';
}

export interface Theme {
  bg: string;
  panel: string;
  panelAlt: string;
  input: string;
  text: string;
  muted: string;
  accent: string;
  accentGreen: string;
  header: string;
  border: string;
  textAccent: string;
  content: string;
  surface: string;
}

export interface CargoItem {
  id?: string;
  concepto: string;
  monto: number;
  categoria?: string;
  cantidad?: number;
  precioUnitario?: number;
  descuento?: number;
  autoGenerated?: boolean;
  sourceType?:
    | 'laboratorio'
    | 'imagen'
    | 'procedimiento'
    | 'quirofano'
    | 'insumo'
    | 'consulta'
    | 'interconsulta'
    | 'hospitalizacion'
    | 'farmacia'
    | 'honorarios'
    | 'manual';
  sourceKey?: string;
  fecha?: string;
  notas?: string;
}

export interface Finanzas {
  montoInicial: number;
  numeroAutorizacion: string;
  estadoTramite: 'En revisión' | 'Autorizado' | 'Rechazado' | 'Finiquitado';
  cargos: CargoItem[];
  abonos: { monto: number; fecha: string; concepto?: string }[];
  descuentoPorcentaje?: number;
  descuentoMonto?: number;
  aplicaIva?: boolean;
  ivaPorcentaje?: number;
  deducible?: number;
  coaseguroPorcentaje?: number;
  topeCoaseguro?: number;
  observaciones?: string;
  deletedAutoSourceKeys?: string[];
}

export interface SignosVitales {
  ta?: string;
  fc?: string;
  fr?: string;
  temp?: string;
  glucosa?: string;
  satO2?: string;
  peso?: string;
  talla?: string;
  notasTriage?: string;
}

export interface Solicitudes {
  lab?: string;
  imaging?: string;
  especialidad?: string;
  labNotas?: string;
  imagingNotas?: string;
  motivoInterconsulta?: string;
  procedimientoConsentimiento?: string;
  riesgosConsentimiento?: string;
}