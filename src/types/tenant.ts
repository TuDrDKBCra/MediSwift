export type DatabaseIsolationMode = 'shared' | 'isolated' | 'demo_sandbox';

export type VersionReleaseChannel = 'trunk_latest' | 'lts_stable' | 'pinned_frozen';

export interface TenantFirebaseConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
}

export interface TenantModuleMatrix {
  urgencias: boolean;
  hospitalizacion: boolean;
  farmacia: boolean;
  laboratorio: boolean;
  imagenologia: boolean;
  aseguradoras: boolean;
  censo: boolean;
  reportes: boolean;
  portalPacientes: boolean;
  quirofano: boolean;
}

export interface TenantThemeTokens {
  primary: string;         // e.g. '#0B2F64' (Navy MediSwift)
  accent: string;          // e.g. '#7CB342' (Lima MediSwift)
  navy: string;            // e.g. '#071527'
  bgLight?: string;        // e.g. '#F1F5F9'
  bgDark?: string;         // e.g. '#060E18'
  surfaceLight?: string;   // e.g. '#FFFFFF'
  surfaceDark?: string;    // e.g. '#0B1F3A'
  fontFamily: string;      // e.g. 'plus-jakarta'
  mode: 'system' | 'light' | 'dark';
  contrast: 'standard' | 'high';
}

export interface TenantProfile {
  id: string;              // Identificador único (slug): 'mediswift-flagship', 'medicaciudad'
  name: string;            // Nombre formal: 'Hospital Médica de la Ciudad' | 'MediSwift Clinical Platform'
  shortName: string;       // Nombre corto: 'Médica de la Ciudad' | 'MediSwift'
  tagline: string;         // Lema: 'Cuidamos la vida — Urgencias 24 hrs'
  address: string;
  phone: string;
  location: string;
  clues?: string;          // Clave CLUES oficial SSA
  oid?: string;            // OID NOM-024
  licenciaSanitaria?: string;    // Licencia Sanitaria COFEPRIS
  responsableSanitario?: string; // Médico Responsable Sanitario (Art. 132 LGS / NOM-024)
  cedulaResponsable?: string;    // Cédula Profesional del Responsable Sanitario
  rfc?: string;                  // RFC del establecimiento
  regimenFiscal?: string;        // Régimen fiscal
  emailContacto?: string;        // Correo oficial de la clínica
  razonSocial?: string;          // Razón social o denominación del arrendatario
  emergencyPhone?: string;       // Teléfono de urgencias 24h
  folioPrefix?: string;          // Prefijo de folios clínicos (ej. REC, EXP)
  rentNotice?: string;           // Leyenda de operación de clínica en renta
  subscription?: {               // Control de renta SaaS multi-clínica
    plan: 'trial' | 'profesional' | 'hospital' | 'enterprise';
    vigenciaHasta?: string;      // Fecha de vencimiento de renta
    maxMedicos?: number;
    maxCamas?: number;
    estado: 'activa' | 'periodo_gracia' | 'suspendida';
  };
  logoUrl?: string;        // URL o data URL del logo institucional
  isNeutral: boolean;      // true = Marca matriz MediSwift sin hospital; false = Hospital cliente
  theme: TenantThemeTokens;
  database: {
    mode: DatabaseIsolationMode;
    customConfig?: TenantFirebaseConfig;
    firestorePrefix?: string; // Para aislamiento multi-colección o proyecto dedicado
    lastBackup?: string;
  };
  modules: TenantModuleMatrix;
  versionControl: {
    channel: VersionReleaseChannel;
    pinnedVersion?: string;
    allowCoreUpdates: boolean;
    lastCoreSyncDate?: string;
  };
  createdAt: string;
  updatedAt: string;
}
