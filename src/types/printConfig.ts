/**
 * MediSwift Clinical Platform - Configuración y Digitalizador de Formatos de Impresión
 * Permite adaptar y digitalizar membretes, tipografía, sellos y pie de página para cada hospital.
 */
import { tenantService } from '../services/tenantService';
import {
  HOSPITAL_NAME,
  HOSPITAL_ADDRESS,
  HOSPITAL_PHONE,
  HOSPITAL_LOGO_BASE64,
  HOSPITAL_LEGAL_NOTE,
} from '../constants/hospitalBranding';

export type PrintHeaderLayout = 'modern' | 'classic' | 'centered';
export type PrintPaperMargin = 'normal' | 'compact' | 'preprinted';

export interface HospitalPrintConfig {
  /** Identificador del hospital o tenant */
  tenantId: string;
  /** Estilo de encabezado / membrete */
  headerLayout: PrintHeaderLayout;
  /** Margen y comportamiento de papel: preprinted oculta el membrete impreso para respetar papel membretado físico */
  paperMargin: PrintPaperMargin;
  /** Margen superior en milímetros para calibración fina con papel físico */
  topMarginMm: number;
  /** Color de acento institucional para líneas, cabeceras y plecas (hex) */
  accentColor: string;
  /** Razón social / Nombre del hospital para membrete */
  institutionName: string;
  /** Subtítulo institucional o departamento (ej. 'Centro Hospitalario de Especialidades') */
  subtitle: string;
  /** Dirección física */
  address: string;
  /** Teléfono y conmutador */
  phone: string;
  /** Clave CLUES */
  clues: string;
  /** Registro sanitario / OID */
  sanitaryRegistry?: string;
  /** Mostrar u ocultar logotipo en el encabezado */
  showLogo: boolean;
  /** Logotipo institucional en Base64 o URL (Zero-Box compliant) */
  logoUrl?: string;
  /** Leyenda legal al pie de página (NOM-004 / NOM-024) */
  footerLegalText: string;
  /** Mostrar sello digital o firma electrónica al calce */
  showDigitalSeal: boolean;
  /** Mostrar código QR de validación en documentos */
  showValidationQr: boolean;
  /** Mostrar marca de agua institucional tenue */
  showWatermark: boolean;
  /** Texto de la marca de agua */
  watermarkText?: string;
  /** Fecha de última modificación */
  updatedAt?: string;
}

const STORAGE_PREFIX = 'mediswift_print_config_';

export function getDefaultPrintConfigForTenant(tenantId?: string): HospitalPrintConfig {
  const activeTenant = tenantService.getActiveTenant();
  const id = tenantId || activeTenant.id;
  const tenant = tenantService.getRegistry().find((t) => t.id === id) || activeTenant;

  const isMedica = id === 'medicaciudad';
  const name = isMedica ? HOSPITAL_NAME : tenant.name || 'MediSwift Clinical Platform';
  const address = isMedica ? HOSPITAL_ADDRESS : tenant.address || 'Av. Principal #100, Col. Centro';
  const phone = isMedica ? HOSPITAL_PHONE : tenant.phone || 'Tel. (686) 500-0000';
  const clues = isMedica ? 'BCSMS000720' : tenant.clues || 'MSW-CLINIC-01';
  const logo = isMedica
    ? HOSPITAL_LOGO_BASE64
    : tenant.logoUrl && !tenant.logoUrl.includes('mediswift-logo')
      ? tenant.logoUrl
      : HOSPITAL_LOGO_BASE64;

  return {
    tenantId: id,
    headerLayout: 'modern',
    paperMargin: 'normal',
    topMarginMm: 0,
    accentColor: tenant.theme?.primary || '#0B2F64',
    institutionName: name,
    subtitle: tenant.tagline || 'Atención Médica Integral y Urgencias 24 Horas',
    address,
    phone,
    clues,
    sanitaryRegistry: tenant.oid || '2.16.840.1.113883.3.215.1',
    showLogo: true,
    logoUrl: logo,
    footerLegalText: HOSPITAL_LEGAL_NOTE || 'Documento clínico confidencial expedido conforme a la NOM-004-SSA3-2012 y NOM-024-SSA3-2012.',
    showDigitalSeal: true,
    showValidationQr: true,
    showWatermark: false,
    watermarkText: name,
    updatedAt: new Date().toISOString(),
  };
}

export function getHospitalPrintConfig(tenantId?: string): HospitalPrintConfig {
  const targetId = tenantId || tenantService.getActiveTenant().id;
  const key = `${STORAGE_PREFIX}${targetId}`;

  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...getDefaultPrintConfigForTenant(targetId),
        ...parsed,
      };
    }
  } catch (err) {
    console.warn('Error leyendo configuración de impresión de localStorage:', err);
  }

  return getDefaultPrintConfigForTenant(targetId);
}

export function saveHospitalPrintConfig(tenantId: string, config: HospitalPrintConfig): void {
  const key = `${STORAGE_PREFIX}${tenantId}`;
  try {
    const payload = {
      ...config,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(key, JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent('mediswift_print_config_changed', { detail: payload }));
  } catch (err) {
    console.warn('Error guardando configuración de impresión en localStorage:', err);
  }
}
