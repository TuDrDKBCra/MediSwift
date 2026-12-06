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
  bgLight?: string;        // e.g. '#F8FAFC'
  bgDark?: string;         // e.g. '#090D16'
  surfaceLight?: string;   // e.g. '#FFFFFF'
  surfaceDark?: string;    // e.g. '#111827'
  useCustomShellSurfaces?: boolean;
  fontFamily: string;      // e.g. 'plus-jakarta'
  mode: 'system' | 'light' | 'dark';
  contrast: 'standard' | 'high';
}

export interface TenantHostingConfig {
  enabled: boolean;
  siteIdMediSwift: string;
  siteIdAcheSwift: string;
  customDomainMediSwift?: string;
  customDomainAcheSwift?: string;
  status: 'not_provisioned' | 'pending_dns' | 'active';
  provisionedAt?: string;
  lastDeployedAt?: string;
}

export interface TenantProfile {
  id: string;              // Identificador único (slug): 'mediswift-flagship', 'medicaciudad'
  name: string;            // Nombre formal: 'MediSwift' | 'MediSwift Clinical Platform'
  shortName: string;       // Nombre corto: 'MediSwift' | 'MediSwift'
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
  faviconUrl?: string;     // Icono de pestaña superior del navegador web (Favicon)
  appIconUrl?: string;     // Icono de escritorio / menú (PC) y pantalla de inicio (móviles)
  appIcon192Url?: string;  // Variante PNG 192x192 para PWA / Android / PC
  appIcon512Url?: string;  // Variante PNG 512x512 para PWA / Escritorio
  appleTouchIconUrl?: string; // Variante PNG 180x180 para iOS / iPadOS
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
  /** Personalización independiente de dominio / Firebase Hosting multi-site */
  hosting?: TenantHostingConfig;
  createdAt: string;
  updatedAt: string;
}

/** Registro de ruteo por dominio/subdominio en `/domain_routes/{normalizedHostname}` */
export interface DomainRouteRecord {
  hostname: string;
  institutionId: string;
  tenantId?: string;
  primaryDomain?: string;
  appTarget?: 'mediswift' | 'ache-swift';
  customBranding?: Record<string, unknown>;
  isPrimary: boolean;
  status: 'active' | 'disabled' | 'pending_dns';
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
}

/** Configuración visual White-Label en `/institutions/{institutionId}/config/design` */
export interface TenantDesignConfig {
  institutionId: string;
  displayName: string;
  shortName: string;
  tagline?: string;
  logoUrl?: string;
  logoDarkUrl?: string;
  faviconUrl?: string;
  appIconUrl?: string;
  appIcon192Url?: string;
  appIcon512Url?: string;
  appleTouchIconUrl?: string;
  logoHeightPx?: number;
  primary: string;
  navy: string;
  accent: string;
  bgLight: string;
  bgDark: string;
  surfaceLight: string;
  surfaceDark: string;
  useCustomShellSurfaces?: boolean;
  fontFamily: string;
  mode: 'system' | 'light' | 'dark';
  contrast: 'standard' | 'high';
  sheetFontFamily?: string;
  sheetSecTitleSize?: number;
  sheetLblSize?: number;
  sheetValSize?: number;
  sheetBoxDensity?: 'compact' | 'standard' | 'spacious';
  paperMargin?: 'compacto' | 'normal' | 'amplio';
  topMarginMm?: number;
  isPreprinted?: boolean;
  showWatermark?: boolean;
  watermarkOpacity?: number;
  headerLayout?: 'left' | 'centered';
  updatedAt: string;
}

/** Configuración operativa y legal en `/institutions/{institutionId}/config/operations` */
export interface TenantOperationalConfig {
  institutionId: string;
  razonSocial?: string;
  rfc?: string;
  regimenFiscal?: string;
  clues?: string;
  oid?: string;
  licenciaSanitaria?: string;
  responsableSanitario?: string;
  cedulaResponsable?: string;
  address?: string;
  phone?: string;
  emergencyPhone?: string;
  emailContacto?: string;
  location?: string;
  folioPrefix?: string;
  recipeFolioPrefix?: string;
  rentNotice?: string;
  defaultLanding?: 'inicio' | 'urgencias';
  showPatientCounter?: boolean;
  compactHeader?: boolean;
  soundNotifications?: boolean;
  autoLockReminders?: boolean;
  activeDoctorTurn?: {
    nombre: string;
    cedula?: string;
    especialidad?: string;
    area?: string;
    updatedAt?: string;
  } | null;
  modules: TenantModuleMatrix;
  hosting?: TenantHostingConfig;
  subscription?: TenantProfile['subscription'];
  versionControl?: TenantProfile['versionControl'];
  updatedAt: string;
}

/** Tarifario exclusivo de la institución en `/institutions/{institutionId}/config/service_prices` */
export interface TenantServicePricesConfig {
  institutionId: string;
  items: Array<{
    id: string;
    codigo?: string;
    nombre: string;
    categoria?: string;
    precio: number;
    moneda?: string;
    activo: boolean;
  }>;
  updatedAt: string;
}

/** Catálogos habilitados de la institución en `/institutions/{institutionId}/config/catalogs` */
export interface TenantCatalogsConfig {
  institutionId: string;
  especialidadesActivas?: string[];
  aseguradorasHabilitadas?: Array<{
    id: string;
    nombre: string;
    activa: boolean;
  }>;
  medicos?: Array<{
    id: string;
    nombre: string;
    cedula: string;
    universidad?: string;
    caracter?: string;
    activo: boolean;
    createdAt?: string;
  }>;
  estudiosLaboratorio?: string[];
  estudiosImagenologia?: string[];
  updatedAt: string;
}

/** Administrador maestro de la plataforma en `/platform_admins/{uid}` */
export interface PlatformAdminRecord {
  uid: string;
  email: string;
  nombre: string;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}
