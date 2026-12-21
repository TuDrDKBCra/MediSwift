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
  /** Altura del logotipo institucional en documentos impresos (px, 28 - 160) */
  logoHeightPx?: number;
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
  const isFlagship = id === 'mediswift-flagship' || id === 'mediswift-general';
  const tenant = tenantService.getRegistry().find((t) => t.id === id) || activeTenant;
  const inst = clinicalInstitutionService
    .getInstitutions()
    .find((i) => i.id === id || (id === 'mediswift-flagship' && i.id === 'mediswift-general'));

  const name =
    tenant.name ||
    inst?.name ||
    (isFlagship ? (HOSPITAL_NAME || 'MediSwift Clinical Platform') : '');
  const address =
    tenant.address ||
    inst?.address ||
    (isFlagship ? (HOSPITAL_ADDRESS || '') : '');
  const phone =
    tenant.phone ||
    inst?.phone ||
    (isFlagship ? (HOSPITAL_PHONE || '') : '');
  const clues = tenant.clues || (inst as any)?.clues || '';
  const rawTenantLogo = tenant.logoUrl && !tenant.logoUrl.includes('logo-medicaciudad') ? tenant.logoUrl : '';
  const rawInstLogo = inst?.logoUrl && !inst.logoUrl.includes('logo-medicaciudad') ? inst.logoUrl : '';
  const cleanLogo = (u: string) =>
    !u || (!isFlagship && (u === '/logo-mediswift.png' || u === '/mediswift-logo.png' || u.includes('mediswift-logo')))
      ? ''
      : u;
  const logo =
    cleanLogo(rawTenantLogo) ||
    cleanLogo(rawInstLogo) ||
    (isFlagship ? (HOSPITAL_LOGO_BASE64 || '/logo-mediswift.png') : '');

  return {
    tenantId: id,
    headerLayout: 'modern',
    paperMargin: 'normal',
    topMarginMm: 0,
    accentColor: tenant.theme?.primary || inst?.primaryColor || '#0B2F64',
    institutionName: name,
    subtitle: tenant.tagline || inst?.tagline || '',
    address,
    phone,
    clues,
    sanitaryRegistry: tenant.oid || '',
    showLogo: isFlagship || Boolean(logo),
    logoUrl: logo,
    logoHeightPx: 64,
    footerLegalText:
      (isFlagship ? HOSPITAL_LEGAL_NOTE : '') ||
      (name ? `${name} · Documento Oficial de Consulta y Expediente Clínico` : 'Documento Oficial de Consulta y Expediente Clínico'),
    showDigitalSeal: false,
    showValidationQr: false,
    showWatermark: false,
    watermarkText: name,
    updatedAt: new Date().toISOString(),
  };
}

export function getHospitalPrintConfig(tenantId?: string): HospitalPrintConfig {
  const targetId = tenantId || tenantService.getActiveTenant().id;
  const key = `${STORAGE_PREFIX}${targetId}`;
  const defaults = getDefaultPrintConfigForTenant(targetId);

  if (typeof localStorage === 'undefined') {
    return defaults;
  }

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
  if (typeof localStorage === 'undefined') return;
  try {
    const payload: HospitalPrintConfig = cleanFirestoreData({
      ...current,
      ...config,
      tenantId: targetId,
      updatedAt: new Date().toISOString(),
    });
    localStorage.setItem(key, JSON.stringify(payload));
    if (typeof payload.logoHeightPx === 'number' && Number.isFinite(payload.logoHeightPx)) {
      const clampedH = Math.min(Math.max(Math.round(payload.logoHeightPx), 28), 160);
      localStorage.setItem(`ms:v2:${targetId}:print_logo_height`, String(clampedH));
    }
    void idbSetSetting(key, payload);
    try {
      window.dispatchEvent(new CustomEvent('mediswift_print_config_changed', { detail: payload }));
    } catch {}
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
      try {
        localStorage.setItem(key, JSON.stringify(merged));
        if (typeof merged.logoHeightPx === 'number' && Number.isFinite(merged.logoHeightPx)) {
          const clampedH = Math.min(Math.max(Math.round(merged.logoHeightPx), 28), 160);
          localStorage.setItem(`ms:v2:${targetId}:print_logo_height`, String(clampedH));
        }
        window.dispatchEvent(new CustomEvent('mediswift_print_config_changed', { detail: merged }));
      } catch {
        /* localStorage o CustomEvent no disponible */
      }
      persistBootBrandingSnapshot(targetId, {
        ...(merged.logoUrl ? { logoUrl: merged.logoUrl } : {}),
        ...(merged.institutionName ? { displayName: merged.institutionName } : {}),
        ...(merged.subtitle ? { tagline: merged.subtitle } : {}),
        ...(merged.address ? { address: merged.address } : {}),
        ...(merged.phone ? { phone: merged.phone } : {}),
        ...(merged.clues ? { clues: merged.clues } : {}),
        hydrated: true,
      });
      onUpdate(merged);
    },
  });
}

export interface ResolvedPrintBranding {
  cfg: HospitalPrintConfig;
  isFlagship: boolean;
  name: string;
  subtitle: string;
  address: string;
  phone: string;
  clues: string;
  sanitaryRegistry: string;
  logoUrl: string;
  showLogo: boolean;
  accentColor: string;
  fontFamily: string;
  logoHeightPx: number;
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
  const resolvedTid = cfg.tenantId || defaults.tenantId || 'mediswift-flagship';
  const isFlagship = resolvedTid === 'mediswift-flagship' || resolvedTid === 'mediswift-general';
  const name = (cfg.institutionName || defaults.institutionName || (isFlagship ? 'MediSwift Clinical Platform' : '')).trim();
  const subtitle = (cfg.subtitle ?? defaults.subtitle ?? '').trim();
  const address = (cfg.address ?? defaults.address ?? '').trim();
  const phone = (cfg.phone ?? defaults.phone ?? '').trim();
  const clues = (cfg.clues ?? defaults.clues ?? '').trim();
  const sanitaryRegistry = (cfg.sanitaryRegistry ?? defaults.sanitaryRegistry ?? '').trim();
  const rawLogo = (cfg.logoUrl || defaults.logoUrl || (isFlagship ? HOSPITAL_LOGO_BASE64 : '')).trim();
  const logoUrl =
    !isFlagship && (rawLogo === '/logo-mediswift.png' || rawLogo === '/mediswift-logo.png' || rawLogo.includes('mediswift-logo'))
      ? ''
      : rawLogo;
  const accentColor = (cfg.accentColor || defaults.accentColor || '#0B2F64').trim();
  const fmtSettings = clinicalInstitutionService.getFormatSettings();
  const fontFamily = String(fmtSettings?.fontFamily || '').trim();
  let storedLogoH = NaN;
  try {
    const rawStored = localStorage.getItem(`ms:v2:${resolvedTid}:print_logo_height`);
    if (rawStored) storedLogoH = Number(rawStored);
  } catch {}
  const rawLogoH =
    Number.isFinite(storedLogoH) && storedLogoH >= 28
      ? storedLogoH
      : Number(cfg.logoHeightPx || fmtSettings?.logoHeight || 64);
  const logoHeightPx = Number.isFinite(rawLogoH) && rawLogoH > 0 ? Math.min(Math.max(Math.round(rawLogoH), 28), 160) : 64;

  return {
    cfg,
    isFlagship,
    name,
    subtitle,
    address,
    phone,
    clues,
    sanitaryRegistry,
    logoUrl,
    showLogo: cfg.showLogo !== false && Boolean(logoUrl),
    accentColor,
    fontFamily,
    logoHeightPx,
    headerLayout: cfg.headerLayout || 'modern',
    paperMargin: cfg.paperMargin || 'normal',
    isPreprinted: cfg.paperMargin === 'preprinted',
    isCompact: cfg.paperMargin === 'compact',
    topMarginMm: Number(cfg.topMarginMm) || 0,
    footerLegalText:
      cfg.footerLegalText ||
      defaults.footerLegalText ||
      name,
    showDigitalSeal: false,
    showValidationQr: false,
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
      ? `<img class="msw-print-logo" src="${escHtml(b.logoUrl)}" alt="Logo" style="height:var(--as-logo-max-h, ${b.logoHeightPx}px);max-height:var(--as-logo-max-h, ${b.logoHeightPx}px);max-width:min(360px, calc(var(--as-logo-max-h, ${b.logoHeightPx}px) * 4.2));width:auto;object-fit:contain;background:transparent;" onerror="this.style.display='none'" />`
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
  const hospName = (b.name || (b.isFlagship ? 'MediSwift Clinical Platform' : '')).trim();
  const rawTag = (b.subtitle || '').trim();
  const hospTagline = /^expediente\s+cl[ií]nico\s+oficial$/i.test(rawTag) ? '' : rawTag;
  const rawPhone = (b.phone || '').trim();
  const phonePart = rawPhone ? (/^tel\.?\b/i.test(rawPhone) ? rawPhone : `Tel. ${rawPhone}`) : '';
  const rawAddr = (b.address || '').trim();
  const cleanAddress = rawAddr.replace(/^(?:direcci[oó]n|domicilio)\s*:\s*/i, '').trim();
  const contact = [phonePart, cleanAddress].filter(Boolean).join(' · ');

  if (!hospName && !hospTagline && !contact) return '';

  return `
    <div class="msw-configurable-footer as-footer" data-block="pie_pagina" style="border-top-color:${escHtml(b.accentColor)};">
      ${hospName ? `<div class="as-footer-name" style="color:${escHtml(b.accentColor)};">${escHtml(hospName.toUpperCase())}</div>` : ''}
      ${hospTagline ? `<div class="as-footer-tagline">${escHtml(hospTagline)}</div>` : ''}
      ${contact ? `<div class="as-footer-contact">${escHtml(contact)}</div>` : ''}
    </div>
  `;
}

if (typeof window !== 'undefined' && !(window as unknown as Record<string, unknown>).__mswPrintLogoMsgListener) {
  (window as unknown as Record<string, unknown>).__mswPrintLogoMsgListener = true;
  window.addEventListener('message', (ev: MessageEvent) => {
    try {
      if (!ev || ev.origin !== window.location.origin) return;
      const d = ev.data as { type?: string; clinicId?: string; logoHeightPx?: number } | null;
      if (!d || d.type !== 'MEDISWIFT_PRINT_LOGO_SIZE_UPDATED') return;
      const px = Math.round(Number(d.logoHeightPx));
      if (!Number.isFinite(px) || px < 28 || px > 160) return;
      const targetTid = String(d.clinicId || tenantService.getActiveTenant().id || 'mediswift-flagship').trim();
      saveHospitalPrintConfig(targetTid, { logoHeightPx: px });
      clinicalInstitutionService.saveFormatSettings({ logoHeight: px }, targetTid);
    } catch {}
  });
}
