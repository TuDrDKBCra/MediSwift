export interface Patient {
  id: string;
  nombre: string;
  fechaIngreso: string;
  horaRecepcion?: string;
  prioridad: 'Rojo' | 'Amarillo' | 'Verde';
  estado: 'Espera Triage' | 'En Consulta' | 'Espera Aseguradora' | 'Alta';
  aseguradora: string;
  edad: number;
  poliza?: string;
  siniestro?: string;
  mecanismo?: string;
  especialidad?: string;
  signosVitales?: SignosVitales;
  solicitudes?: Solicitudes;
  notaMedica?: string;
  receta?: string | RecetaItem[];
  finanzas?: Finanzas;
  [key: string]: unknown;
}

export interface RecetaItem {
  medicamento: string;
  indicacion: string;
}

export interface Med {
  id: string;
  codigo: string;
  nombre: string;
  presentacion: string;
  stock: number;
  unidad: string;
  categoria: string;
  lote?: string;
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

export interface Finanzas {
  montoInicial: number;
  numeroAutorizacion: string;
  estadoTramite: 'En revisión' | 'Autorizado' | 'Rechazado' | 'Finiquitado';
  cargos: { concepto: string; monto: number }[];
  abonos: { monto: number; fecha: string }[];
}

export interface SignosVitales {
  ta?: string;
  fc?: string;
  fr?: string;
  temp?: string;
  glucosa?: string;
  satO2?: string;
  notasTriage?: string;
}

export interface Solicitudes {
  lab?: string;
  imaging?: string;
  especialidad?: string;
  labNotas?: string;
  imagingNotas?: string;
}