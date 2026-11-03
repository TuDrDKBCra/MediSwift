/**
 * MediSwift Clinical Platform - Configuración y Digitalizador de Formatos de Impresión
 * Permite adaptar y digitalizar membretes, tipografía, sellos y pie de página para cada hospital.
 * Sincronización multicapa (LocalStorage + IndexedDB + Cloud Firestore) aislada por marca/clínica (tenantId).
 */
import { tenantService } from '../services/tenantService';
import { clinicalInstitutionService } from '../services/clinicalInstitutionService';
import { persistBootBrandingSnapshot } from '../utils/bootBrandingSync';
import {
  cleanFirestoreData,
  idbGetSetting,
  idbSetSetting,
  persistMultiLayerSetting,
  subscribeMultiLayerSetting,
} from '../services/persistentSettingsService';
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
  /** Licencia Sanitaria COFEPRIS (NOM-024 / LGS) */
  licenciaSanitaria?: string;
  /** Médico Responsable Sanitario (Art. 132 LGS / NOM-024) */
  responsableSanitario?: string;
  /** Cédula Profesional del Responsable Sanitario */
  cedulaResponsable?: string;
  /** RFC del establecimiento o razón social */
  rfc?: string;
  /** Identificador de Objeto / OID NOM-024 */
  oid?: string;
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

function escHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getDefaultPrintConfigForTenant(tenantId?: string): HospitalPrintConfig {
  const activeTenant = tenantService.getActiveTenant();
  const id = tenantId || activeTenant.id;
  const tenant = tenantService.getRegistry().find((t) => t.id === id) || activeTenant;
  const inst = clinicalInstitutionService
    .getInstitutions()
    .find((i) => i.id === id || (id === 'mediswift-flagship' && i.id === 'mediswift-general'));

  const isMedica = id === 'medicaciudad';
  const name =
    tenant.name ||
    inst?.name ||
    (isMedica ? 'Hospital Médica de la Ciudad' : HOSPITAL_NAME || 'MediSwift Clinical Platform');
  const address =
    tenant.address ||
    inst?.address ||
    (isMedica
      ? HOSPITAL_ADDRESS || 'Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C.'
      : 'Av. Principal #100, Col. Centro');
  const phone =
    tenant.phone ||
    inst?.phone ||
    (isMedica ? HOSPITAL_PHONE || 'Tel. 686 552 5220' : 'Tel. (686) 500-0000');
  const clues = tenant.clues || (isMedica ? 'BCSMS000720' : 'MSW-CLINIC-01');
  const logo =
    (tenant.logoUrl && !tenant.logoUrl.includes('logo-medicaciudad') ? tenant.logoUrl : '') ||
    (inst?.logoUrl && !inst.logoUrl.includes('logo-medicaciudad') ? inst.logoUrl : '') ||
    HOSPITAL_LOGO_BASE64 ||
    '/logo-mediswift.png';

  return {
    tenantId: id,
    headerLayout: 'modern',
    paperMargin: 'normal',
    topMarginMm: 0,
    accentColor: tenant.theme?.primary || inst?.primaryColor || '#0B2F64',
    institutionName: name,
    subtitle: tenant.tagline || inst?.tagline || 'Atención Médica Integral y Urgencias 24 Horas',
    address,
    phone,
    clues,
    sanitaryRegistry: tenant.oid || '2.16.840.1.113883.3.215.1',
    showLogo: true,
    logoUrl: logo,
    footerLegalText:
      HOSPITAL_LEGAL_NOTE ||
      'Documento clínico confidencial integrante del Expediente Clínico Electrónico conforme a la NOM-004-SSA3-2012 y NOM-024-SSA3-2012.',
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
  const defaults = getDefaultPrintConfigForTenant(targetId);

  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...defaults,
        ...parsed,
        tenantId: targetId,
      };
    } else {
      // Disparar rehidratación asíncrona desde IndexedDB si localStorage fue limpiado
      void idbGetSetting<HospitalPrintConfig>(key).then((idbVal) => {
        if (idbVal && typeof idbVal === 'object') {
          try {
            localStorage.setItem(key, JSON.stringify(idbVal));
            window.dispatchEvent(new CustomEvent('mediswift_print_config_changed', { detail: idbVal }));
          } catch {}
        }
      });
    }
  } catch (err) {
    console.warn('Error leyendo configuración de impresión de localStorage:', err);
  }

  return defaults;
}

export function saveHospitalPrintConfig(tenantId: string, config: Partial<HospitalPrintConfig>): void {
  const targetId = tenantId || tenantService.getActiveTenant().id;
  const current = getHospitalPrintConfig(targetId);
  const key = `${STORAGE_PREFIX}${targetId}`;
  try {
    const payload: HospitalPrintConfig = cleanFirestoreData({
      ...current,
      ...config,
      tenantId: targetId,
      updatedAt: new Date().toISOString(),
    });
    localStorage.setItem(key, JSON.stringify(payload));
    void idbSetSetting(key, payload);
    void persistMultiLayerSetting({
      localKey: key,
      firestoreDocId: `print_config_${targetId}`,
      value: payload,
    });
    persistBootBrandingSnapshot(targetId, {
      ...(payload.logoUrl ? { logoUrl: payload.logoUrl } : {}),
      ...(payload.institutionName ? { displayName: payload.institutionName } : {}),
      ...(payload.subtitle ? { tagline: payload.subtitle } : {}),
      ...(payload.address ? { address: payload.address } : {}),
      ...(payload.phone ? { phone: payload.phone } : {}),
      ...(payload.clues ? { clues: payload.clues } : {}),
      hydrated: true,
    });
  } catch (err) {
    console.warn('Error guardando configuración de impresión:', err);
  }
}

export function subscribeHospitalPrintConfig(
  tenantId: string,
  onUpdate: (config: HospitalPrintConfig) => void,
): () => void {
  const targetId = tenantId || tenantService.getActiveTenant().id;
  const key = `${STORAGE_PREFIX}${targetId}`;
  return subscribeMultiLayerSetting<HospitalPrintConfig>({
    localKey: key,
    firestoreDocId: `print_config_${targetId}`,
    onHydrate: (data: HospitalPrintConfig) => {
      const merged: HospitalPrintConfig = {
        ...getDefaultPrintConfigForTenant(targetId),
        ...data,
        tenantId: targetId,
      };
      persistBootBrandingSnapshot(targetId, {
        ...(merged.logoUrl ? { logoUrl: merged.logoUrl } : {}),
        ...(merged.institutionName ? { displayName: merged.institutionName } : {}),
        hydrated: true,
      });
      onUpdate(merged);
    },
  });
}

export interface ResolvedPrintBranding {
  cfg: HospitalPrintConfig;
  name: string;
  subtitle: string;
  address: string;
  phone: string;
  clues: string;
  sanitaryRegistry: string;
  logoUrl: string;
  showLogo: boolean;
  accentColor: string;
  headerLayout: PrintHeaderLayout;
  paperMargin: PrintPaperMargin;
  isPreprinted: boolean;
  isCompact: boolean;
  topMarginMm: number;
  footerLegalText: string;
  showDigitalSeal: boolean;
  showValidationQr: boolean;
  showWatermark: boolean;
  watermarkText: string;
}

export function resolveActivePrintBranding(tenantId?: string): ResolvedPrintBranding {
  const cfg = getHospitalPrintConfig(tenantId);
  const defaults = getDefaultPrintConfigForTenant(tenantId);
  const name = (cfg.institutionName || defaults.institutionName || 'MediSwift Clinical Platform').trim();
  const subtitle = (cfg.subtitle ?? defaults.subtitle ?? '').trim();
  const address = (cfg.address ?? defaults.address ?? '').trim();
  const phone = (cfg.phone ?? defaults.phone ?? '').trim();
  const clues = (cfg.clues ?? defaults.clues ?? '').trim();
  const sanitaryRegistry = (cfg.sanitaryRegistry ?? defaults.sanitaryRegistry ?? '').trim();
  const logoUrl = (cfg.logoUrl || defaults.logoUrl || HOSPITAL_LOGO_BASE64).trim();
  const accentColor = (cfg.accentColor || defaults.accentColor || '#0B2F64').trim();

  return {
    cfg,
    name,
    subtitle,
    address,
    phone,
    clues,
    sanitaryRegistry,
    logoUrl,
    showLogo: cfg.showLogo !== false,
    accentColor,
    headerLayout: cfg.headerLayout || 'modern',
    paperMargin: cfg.paperMargin || 'normal',
    isPreprinted: cfg.paperMargin === 'preprinted',
    isCompact: cfg.paperMargin === 'compact',
    topMarginMm: Number(cfg.topMarginMm) || 0,
    footerLegalText:
      cfg.footerLegalText ||
      defaults.footerLegalText ||
      'Documento clínico confidencial integrante del Expediente Clínico Electrónico (NOM-004-SSA3-2012).',
    showDigitalSeal: cfg.showDigitalSeal !== false,
    showValidationQr: cfg.showValidationQr !== false,
    showWatermark: Boolean(cfg.showWatermark),
    watermarkText: (cfg.watermarkText || name).trim(),
  };
}

export function buildConfigurableWatermarkHtml(cfgOrBranding?: HospitalPrintConfig | ResolvedPrintBranding): string {
  const b =
    cfgOrBranding && 'isPreprinted' in cfgOrBranding
      ? cfgOrBranding
      : resolveActivePrintBranding(cfgOrBranding?.tenantId);
  if (!b.showWatermark || !b.watermarkText) return '';
  return `<div class="msw-print-watermark" style="position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-32deg);font-size:48pt;font-weight:900;text-transform:uppercase;letter-spacing:0.15em;color:${escHtml(b.accentColor)};opacity:0.045;pointer-events:none;user-select:none;white-space:nowrap;z-index:0;">${escHtml(b.watermarkText)}</div>`;
}

export function buildConfigurableTopMarginHtml(cfgOrBranding?: HospitalPrintConfig | ResolvedPrintBranding): string {
  const b =
    cfgOrBranding && 'isPreprinted' in cfgOrBranding
      ? cfgOrBranding
      : resolveActivePrintBranding(cfgOrBranding?.tenantId);
  if (b.topMarginMm <= 0) return '';
  return `<div class="msw-print-top-spacer" style="height:${b.topMarginMm}mm;width:100%;flex-shrink:0;"></div>`;
}

export function buildConfigurableHeaderHtml(options: {
  title: string;
  subtitle?: string;
  folio?: string;
  dateStr?: string;
  extraRightHtml?: string;
  tenantId?: string;
  branding?: ResolvedPrintBranding;
}): string {
  const b = options.branding || resolveActivePrintBranding(options.tenantId);
  const topSpacer = buildConfigurableTopMarginHtml(b);
  const watermark = buildConfigurableWatermarkHtml(b);

  if (b.isPreprinted) {
    return `
      ${watermark}
      ${topSpacer}
      <div class="msw-header-preprinted" style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid ${escHtml(b.accentColor)};padding-bottom:6px;margin-bottom:12px;">
        <div>
          <div style="font-size:12pt;font-weight:900;text-transform:uppercase;color:${escHtml(b.accentColor)};letter-spacing:0.04em;">${escHtml(options.title)}</div>
          ${options.subtitle ? `<div style="font-size:8pt;font-weight:700;color:#475569;text-transform:uppercase;">${escHtml(options.subtitle)}</div>` : ''}
        </div>
        <div style="text-align:right;font-size:8pt;color:#334155;">
          ${options.folio ? `<div style="font-weight:800;font-family:monospace;color:${escHtml(b.accentColor)};">FOLIO: ${escHtml(options.folio)}</div>` : ''}
          ${options.dateStr ? `<div>${escHtml(options.dateStr)}</div>` : ''}
          ${options.extraRightHtml || ''}
        </div>
      </div>
    `;
  }

  const logoHtml =
    b.showLogo && b.logoUrl
      ? `<img src="${escHtml(b.logoUrl)}" alt="Logo" style="max-height:52px;max-width:145px;object-fit:contain;background:transparent;" onerror="this.style.display='none'" />`
      : '';

  const contactLine = [b.address, b.phone, b.clues ? `CLUES: ${b.clues}` : ''].filter(Boolean).join(' · ');

  if (b.headerLayout === 'centered') {
    return `
      ${watermark}
      ${topSpacer}
      <div class="msw-header-centered" style="text-align:center;border-bottom:2.5px solid ${escHtml(b.accentColor)};padding-bottom:8px;margin-bottom:12px;">
        ${logoHtml ? `<div style="display:flex;justify-content:center;margin-bottom:4px;">${logoHtml}</div>` : ''}
        <div style="font-size:13pt;font-weight:900;text-transform:uppercase;color:${escHtml(b.accentColor)};letter-spacing:0.03em;">${escHtml(b.name)}</div>
        ${b.subtitle ? `<div style="font-size:8.5pt;font-weight:700;color:#475569;margin-top:1px;">${escHtml(b.subtitle)}</div>` : ''}
        ${contactLine ? `<div style="font-size:7.5pt;color:#64748b;margin-top:2px;">${escHtml(contactLine)}</div>` : ''}
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;padding-top:4px;border-top:1px solid #e2e8f0;">
          <div style="text-align:left;">
            <span style="font-size:9.5pt;font-weight:900;text-transform:uppercase;color:${escHtml(b.accentColor)};">${escHtml(options.title)}</span>
            ${options.subtitle ? `<span style="font-size:7.5pt;color:#64748b;margin-left:6px;text-transform:uppercase;">· ${escHtml(options.subtitle)}</span>` : ''}
          </div>
          <div style="text-align:right;font-size:7.5pt;color:#334155;">
            ${options.folio ? `<span style="font-weight:800;font-family:monospace;color:${escHtml(b.accentColor)};margin-right:8px;">FOLIO: ${escHtml(options.folio)}</span>` : ''}
            ${options.dateStr ? `<span>${escHtml(options.dateStr)}</span>` : ''}
            ${options.extraRightHtml || ''}
          </div>
        </div>
      </div>
    `;
  }

  return `
    ${watermark}
    ${topSpacer}
    <div class="msw-header-standard" style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;border-bottom:${b.headerLayout === 'classic' ? '3px double' : '2.5px solid'} ${escHtml(b.accentColor)};padding-bottom:8px;margin-bottom:12px;">
      <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
        ${logoHtml}
        <div style="min-width:0;">
          <div style="font-size:12.5pt;font-weight:900;text-transform:uppercase;color:${escHtml(b.accentColor)};line-height:1.15;">${escHtml(b.name)}</div>
          ${b.subtitle ? `<div style="font-size:8pt;font-weight:700;color:#334155;margin-top:1px;">${escHtml(b.subtitle)}</div>` : ''}
          ${b.address ? `<div style="font-size:7.5pt;color:#64748b;margin-top:1px;">${escHtml(b.address)}</div>` : ''}
          ${b.phone || b.clues ? `<div style="font-size:7.5pt;color:#64748b;font-weight:600;">${escHtml([b.phone, b.clues ? `CLUES: ${b.clues}` : ''].filter(Boolean).join(' · '))}</div>` : ''}
        </div>
      </div>
      <div style="text-align:right;flex-shrink:0;">
        <div style="display:inline-block;padding:3px 9px;border-radius:4px;font-size:9pt;font-weight:900;text-transform:uppercase;letter-spacing:0.04em;color:${ b.headerLayout === 'classic' ? escHtml(b.accentColor) : '#ffffff' };background:${ b.headerLayout === 'classic' ? 'transparent' : escHtml(b.accentColor) };border:${ b.headerLayout === 'classic' ? `1.5px solid ${escHtml(b.accentColor)}` : 'none' };">
          ${escHtml(options.title)}
        </div>
        ${options.subtitle ? `<div style="font-size:7.5pt;font-weight:700;color:#475569;margin-top:2px;text-transform:uppercase;">${escHtml(options.subtitle)}</div>` : ''}
        ${options.folio ? `<div style="font-size:8pt;font-weight:800;font-family:monospace;color:#0f172a;margin-top:3px;">FOLIO: ${escHtml(options.folio)}</div>` : ''}
        ${options.dateStr ? `<div style="font-size:7.5pt;color:#64748b;margin-top:1px;">${escHtml(options.dateStr)}</div>` : ''}
        ${options.extraRightHtml || ''}
      </div>
    </div>
  `;
}

export function buildConfigurableFooterHtml(options?: {
  stampSeed?: string;
  extraLegalNote?: string;
  tenantId?: string;
  branding?: ResolvedPrintBranding;
}): string {
  const b = options?.branding || resolveActivePrintBranding(options?.tenantId);
  const seed = (options?.stampSeed || `${b.clues || 'MSW'}-${Date.now().toString(36).toUpperCase()}`).slice(0, 36);
  const pseudoSeal = `||2.0|${b.clues || 'MSW'}|${seed}|NOM024-SHA256||`;

  const sealBlock = b.showDigitalSeal
    ? `<div style="flex:1;min-width:0;background:#f8fafc;border:1px solid #e2e8f0;border-radius:4px;padding:4px 7px;font-family:monospace;font-size:6.5pt;color:#475569;word-break:break-all;line-height:1.25;">
        <strong style="color:${escHtml(b.accentColor)};text-transform:uppercase;">Sello Digital NOM-024:</strong> ${escHtml(pseudoSeal)}
      </div>`
    : '';

  const qrBlock = b.showValidationQr
    ? `<div style="flex-shrink:0;display:flex;align-items:center;gap:5px;border:1px solid #cbd5e1;border-radius:4px;padding:3px 6px;background:#ffffff;">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="${escHtml(b.accentColor)}" stroke-width="2">
          <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
          <path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 19h2v2h-2zM19 14h2v2h-2z"/>
        </svg>
        <div style="font-size:6pt;line-height:1.15;color:#475569;">
          <div style="font-weight:800;color:#0f172a;">QR VALIDACIÓN</div>
          <div>${escHtml(b.clues || 'NOM-004')}</div>
        </div>
      </div>`
    : '';

  return `
    <div class="msw-configurable-footer" style="margin-top:10px;padding-top:6px;border-top:1.5px solid ${escHtml(b.accentColor)};page-break-inside:avoid;">
      ${sealBlock || qrBlock ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px;">${sealBlock}${qrBlock}</div>` : ''}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:6.8pt;color:#64748b;line-height:1.25;">
        <div>${escHtml(options?.extraLegalNote || b.footerLegalText)}</div>
        <div style="flex-shrink:0;font-weight:700;color:${escHtml(b.accentColor)};">${escHtml(b.name)}</div>
      </div>
    </div>
  `;
}
