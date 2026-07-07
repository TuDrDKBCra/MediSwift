export interface Patient {
  id: string;
  nombre: string;
  fechaIngreso: string;
  prioridad: 'Rojo' | 'Amarillo' | 'Verde';
  estado: 'Espera Triage' | 'En Consulta' | 'Espera Aseguradora' | 'Alta';
  aseguradora: string;
  edad: number;
  signosVitales?: SignosVitales;
  solicitudes?: Solicitudes;
  // Add other patient properties here based on other components
  [key: string]: any; 
}

export interface Med {
  id: string;
  // Add other medication properties here
  [key: string]: any;
}

export interface Notification {
  text: string;
  type: 'success' | 'error';
}

export interface Theme {
  bg: string;
  panel: string;
  input: string;
  text: string;
  muted: string;
  accent: string;
  accentGreen: string;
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
}
