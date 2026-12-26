import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { ClinicalEvent } from '../types/clinical';
import type { ClinicalEventType } from '../constants/clinicalWorkflow';
import { CLINICAL_EVENT_LABELS } from '../constants/clinicalWorkflow';
import { parseNotaFromPatient, type NotaMedicaNom004 } from '../types/nom004';
import { printAcheSwiftHistoriaClinica } from './printAcheSwiftHc';
import { printAcheSwiftNotaEvolucion } from './printAcheSwiftEvol';
import { printAcheSwiftNotaInterconsulta } from './printAcheSwiftInterconsulta';
import { printAcheSwiftHcPed } from './printAcheSwiftHcPed';
import { printAcheSwiftHcRn } from './printAcheSwiftHcRn';
import { openHtmlInPrintWindow } from './printWindowHelper';
import { resolveClinicalDoctor } from './resolveClinicalDoctor';
import { sanitizeClinicalText } from './sanitizer';
import { clinicalNameParts } from './pdfFormHelpers';
import {
  HOSPITAL_LOGO_BASE64,
  HOSPITAL_NAME,
} from '../constants/hospitalBranding';
import { clinicalInstitutionService } from '../services/clinicalInstitutionService';
import {
  type ResolvedPrintBranding,
  resolveActivePrintBranding,
  buildConfigurableWatermarkHtml,
  buildConfigurableTopMarginHtml,
  buildConfigurableFooterHtml,
} from '../types/printConfig';
import { ALL_CLINICAL_TEMPLATES } from '../constants/clinicalTemplates';
import { displayFolio } from './patientFolio';
import { ageLabel } from './patientAge';
import {
  buildClinicalDocTitle,
  buildClinicalFileName,
  formatDDMMAAAA,
  sanitizeFileNamePart,
  resolveDocTypePrefix,
  resolvePatientInsurerForFileName,
  type ClinicalFileNameOptions,
} from './clinicalFileName';

export {
  buildClinicalDocTitle,
  buildClinicalFileName,
  formatDDMMAAAA,
  sanitizeFileNamePart,
  resolveDocTypePrefix,
};
export type { ClinicalFileNameOptions };

export interface PrintPhysician {
  nombre: string;
  cedulaProfesional?: string;
  especialidad?: string;
  cargo?: string;
}

export type PrintPhysicianProfile = PrintPhysician;

export function escapeHtml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const clean = sanitizeClinicalText(String(value));
  return String(clean)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function physicianFromProfile(profile?: any): PrintPhysician | undefined {
  if (!profile) return undefined;
  const nombre = profile.staffNombre || profile.nombre;
  if (!nombre || !String(nombre).trim()) return undefined;
  return {
    nombre: String(nombre).trim(),
    cedulaProfesional: profile.cedulaProfesional?.trim() || undefined,
    especialidad: profile.especialidad?.trim() || undefined,
    cargo: profile.cargo?.trim() || profile.rol || undefined,
  };
}

function notaFromPatient(patient: Patient): NotaMedicaNom004 {
  return parseNotaFromPatient(
    patient.historiaClinicaNom004,
    typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
  );
}

function dx(patient: Patient): string {
  const nota = notaFromPatient(patient);
  if (nota.diagnostico?.trim()) return nota.diagnostico;
  return typeof patient.diagnostico === 'string' ? patient.diagnostico : '';
}

function recetaText(patient: Patient, notaPlan?: string): string {
  if (typeof patient.receta === 'string' && patient.receta.trim()) return patient.receta;
  if (Array.isArray(patient.receta) && patient.receta.length > 0) {
    return patient.receta.map((r) => `${r.medicamento} — ${r.indicacion}`).join('\n');
  }
  return notaPlan || '';
}

function tryParseJsonVals(raw: string): Record<string, string> | null {
  if (!raw || !raw.trim().startsWith('{')) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, string>;
    }
  } catch {
    // ignore
  }
  return null;
}

export function inferTemplateIdFromEvent(
  type: ClinicalEventType,
  title?: string,
  parsedVals?: Record<string, string> | null,
): string | null {
  if (parsedVals?.__templateId) return parsedVals.__templateId;
  if (type === 'solicitud_laboratorio') return 'sol_lab';
  if (type === 'solicitud_radiologia') return 'sol_imagen';
  if (type === 'nota_evolucion') return 'nota_evolucion';
  if (type === 'nota_ingreso_urgencias' || type === 'nota_ingreso_hospitalizacion') return 'nota_ingreso';
  if (type === 'nota_alta') return 'nota_egreso';
  if (type === 'consentimiento') return 'sol_consentimiento';
  if (type === 'receta') return 'nota_receta';
  if (type === 'signos') return 'nota_triage';
  if (title) {
    const t = title.toLowerCase();
    if (t.includes('laboratorio')) return 'sol_lab';
    if (t.includes('imagenolog') || t.includes('radiolog') || t.includes('gabinete')) return 'sol_imagen';
    if (t.includes('interconsulta')) return 'sol_interconsulta';
    if (t.includes('indicaciones')) return 'sol_indicaciones';
    if (t.includes('consentimiento')) return 'sol_consentimiento';
    if (t.includes('enfermer')) return 'sol_enfermeria';
    if (t.includes('evoluci')) return 'nota_evolucion';
    if (t.includes('egreso') || t.includes('alta')) return 'nota_egreso';
    if (t.includes('ingreso') || t.includes('valoraci')) return 'nota_ingreso';
    if (t.includes('receta')) return 'nota_receta';
    if (t.includes('quirúrgica') || t.includes('quirurgica')) return 'nota_quirurgica';
    if (t.includes('triage')) return 'nota_triage';
    if (t.includes('resumen') || t.includes('constancia')) return 'nota_resumen';
  }
  return null;
}

function resolveFontStackCss(rawFont?: string): string {
  const f = String(rawFont || '').trim();
  if (!f) return '"Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, "Helvetica Neue", Arial, sans-serif';
  const low = f.toLowerCase();
  if (low === 'inter' || low === 'plus-jakarta') return "'Inter', system-ui, -apple-system, sans-serif";
  if (low === 'outfit') return "'Outfit', 'Inter', system-ui, sans-serif";
  if (low === 'segoe ui' || low === 'system') return "'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Arial, sans-serif";
  if (low === 'arial') return 'Arial, Helvetica, sans-serif';
  if (low === 'times new roman' || low === 'playfair display') return "'Times New Roman', Georgia, serif";
  if (low === 'courier prime' || low === 'roboto mono') return "'Courier New', Courier, monospace";
  return f;
}

const INSURER_OR_JUNK_FOLIO_RE = /^(qualitas|qu[aá]litas|chubb|gnp|axa|mapfre|metlife|allianz|banorte|inbursa|pemex|imss|issste|issstecali|seguros?\s*monterrey|monterrey|bupa|panamerican|zurich|hdi|sura|aba|general\s*de\s*seguros|afirme|atlas|latino|particular|consulta[_\s-]*(privada|externa)|privad[ao]|convenio|aseguradora|ningun[ao]?|otro|urgencias|n\/?a|na|pendiente|sin\s*folio|undefined|null|[-—]+)$/i;
const INSURER_PREFIX_FOLIO_RE = /^(seguros?\s+.+|aseguradora\s+.+|mutualidad\s+.+)$/i;

export function sanitizePrintFolio(patient: Patient, extraCandidates?: unknown[]): string {
  const exclude = new Set(
    [patient.aseguradora, (patient as any).modalidad, (patient as any).convenio]
      .filter(Boolean)
      .map((v) => String(v).trim().toLowerCase()),
  );
  const pool = [
    patient.folioNumero,
    patient.folio,
    (patient as any).folioClinico,
    (patient as any)._clinical_folio,
    patient.acheSwift?.data?.folio,
    ...(extraCandidates || []),
    displayFolio(patient),
  ];
  for (const cand of pool) {
    const s = String(cand ?? '').trim();
    if (!s) continue;
    if (exclude.has(s.toLowerCase())) continue;
    if (INSURER_OR_JUNK_FOLIO_RE.test(s) || INSURER_PREFIX_FOLIO_RE.test(s)) continue;
    if (/^\d{4}-\d{2}-\d{2}(?:[T\s].*)?$/i.test(s)) continue;
    if (/^1[5-9]\d{11,}$/.test(s)) continue;
    if (/^[A-Za-z0-9_-]{20,}$/.test(s) && !/^(EXP|HC|MSW|FOL)-/i.test(s)) continue;
    return s;
  }
  return '—';
}

export function formatPrintDateYYYYMMDD(rawDate?: unknown, fallbackTs?: unknown): string {
  for (const val of [rawDate, fallbackTs]) {
    if (val == null || val === '') continue;
    if (typeof val === 'number' && Number.isFinite(val) && val > 100000000000) {
      const dn = new Date(val);
      if (!Number.isNaN(dn.getTime())) {
        return `${dn.getFullYear()}-${String(dn.getMonth() + 1).padStart(2, '0')}-${String(dn.getDate()).padStart(2, '0')}`;
      }
    }
    const s = String(val).trim();
    if (!s || /^[-—]+$/.test(s)) continue;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const dmy = s.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
    if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
    const parsed = new Date(s);
    if (!Number.isNaN(parsed.getTime())) {
      return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
    }
    const ymdPrefix = s.match(/^(\d{4}-\d{2}-\d{2})/);
    if (ymdPrefix) return ymdPrefix[1];
  }
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function formatPrintHour24(rawTime?: unknown, isoFallback?: unknown): string {
  const pad2 = (n: number) => String(n).padStart(2, '0');
  for (const val of [rawTime, isoFallback]) {
    if (val == null || val === '') continue;
    if (typeof val === 'number' && Number.isFinite(val) && val > 100000000000) {
      const dn = new Date(val);
      if (!Number.isNaN(dn.getTime())) return `${pad2(dn.getHours())}:${pad2(dn.getMinutes())}`;
    }
    const s = String(val).trim();
    if (!s || /^[-—]+$/.test(s)) continue;
    const m24 = s.match(/^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/);
    if (m24) return `${m24[1]}:${m24[2]}`;
    const mAmPm = s.match(/^(\d{1,2}):(\d{2})\s*(a\.?\s*m\.?|p\.?\s*m\.?)$/i);
    if (mAmPm) {
      let hh = parseInt(mAmPm[1], 10);
      const isPm = /^p/i.test(mAmPm[3]);
      if (hh === 12) hh = isPm ? 12 : 0;
      else if (isPm) hh += 12;
      return `${pad2(hh)}:${pad2(parseInt(mAmPm[2], 10))}`;
    }
    if (/^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}/.test(s)) {
      const isoD = new Date(s);
      if (!Number.isNaN(isoD.getTime())) return `${pad2(isoD.getHours())}:${pad2(isoD.getMinutes())}`;
    }
  }
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

export function formatPrintVital(rawVal: unknown, unit = ''): string {
  const s = String(rawVal ?? '').trim();
  if (!s || /^[-—]+$/.test(s) || /^n\/?a$/i.test(s)) return '—';
  if (/^[-—]+\s*[a-z°%²/]+$/i.test(s)) return '—';
  if (!unit) return s;
  const norm = s.toLowerCase();
  const uLow = unit.toLowerCase();
  if (
    norm.includes(uLow) ||
    (uLow === 'kg/m²' && (norm.includes('kg/m') || norm.includes('m2'))) ||
    (uLow === '°c' && (norm.includes('°c') || /\bc$/.test(norm))) ||
    (uLow === '%' && norm.includes('%'))
  ) {
    return s;
  }
  return unit === '%' ? `${s}%` : `${s} ${unit}`;
}

export function buildAsPrintCss(branding?: ResolvedPrintBranding, extraCss?: string): string {
  const acc = String(branding?.accentColor || '#1F4E79').replace(/[^#a-zA-Z0-9(),.\s%-]/g, '') || '#1F4E79';
  const fontCss = resolveFontStackCss(branding?.fontFamily);
  const logoH = branding?.logoHeightPx ? Math.min(Math.max(Math.round(branding.logoHeightPx), 28), 160) : 64;
  const pageMargin = branding?.isCompact ? '7mm 9mm 9mm 9mm' : '10mm 12mm 12mm 12mm';

  return `
  @page {
    size: letter portrait;
    margin: ${pageMargin};
  }
  :root {
    --as-accent: ${acc};
    --as-blue: ${acc};
    --blue: ${acc};
    --accent: ${acc};
    --as-accent-soft: #EAF1F7;
    --as-accent-soft: color-mix(in srgb, ${acc} 12%, #ffffff);
    --as-accent-ink: #1a3a5c;
    --as-accent-ink: color-mix(in srgb, ${acc} 85%, #0f172a);
    --as-accent-border: #cbd5e1;
    --as-accent-border: color-mix(in srgb, ${acc} 32%, #cbd5e1);
    --as-sub-bg: #2E75B6;
    --as-sub-bg: color-mix(in srgb, ${acc} 78%, #ffffff);
    --as-light: var(--as-accent-soft);
    --as-border: var(--as-accent-border);
    --as-font: ${fontCss};
    --as-logo-max-h: ${logoH}px;
  }
  * { box-sizing: border-box; }
  html, body {
    font-family: var(--as-font);
    color: #0f172a;
    margin: 0;
    padding: 0;
    font-size: 10.5px;
    line-height: 1.4;
    background: #f1f5f9;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .doc-container, .as-doc-shell {
    max-width: 820px;
    margin: 12px auto 24px;
    background: #ffffff;
    padding: 22px 30px;
    box-shadow: 0 4px 20px rgba(15,23,42,0.10);
    border-radius: 4px;
    position: relative;
    font-family: var(--as-font);
  }
  .as-header, .header {
    display: grid;
    grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
    align-items: center;
    gap: 16px;
    border-bottom: 2px solid var(--as-accent);
    padding-bottom: 8px;
    margin-bottom: 10px;
  }
  .as-header.as-header-centered {
    grid-template-columns: 1fr;
    justify-items: center;
    text-align: center;
    gap: 6px;
  }
  .as-header.as-header-centered .as-header-logo,
  .as-header.as-header-centered .logo-box {
    justify-content: center;
  }
  .as-header.as-header-centered .as-header-spacer,
  .as-header.as-header-centered .header-spacer {
    display: none;
  }
  .as-header.as-header-classic {
    border-bottom: 3px double var(--as-accent);
  }
  .as-header-logo, .header .logo-box {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    min-height: 44px;
    min-width: 0;
    max-width: 340px;
  }
  .as-header-logo img, .as-header img, .header .logo-box img, .msw-print-logo {
    height: var(--as-logo-max-h, 64px);
    max-height: var(--as-logo-max-h, 64px);
    max-width: min(340px, 100%, calc(var(--as-logo-max-h, 64px) * 4.2));
    width: auto;
    object-fit: contain;
    background: transparent;
    display: block;
    margin: 0;
  }
  .as-header-center, .header .header-center {
    text-align: center;
    min-width: 0;
  }
  .as-header-center h2, .as-header h2, .header h2, .ne-title {
    margin: 0;
    color: var(--as-accent);
    font-size: 17px;
    font-weight: 800;
    letter-spacing: 0.6px;
    text-transform: uppercase;
    line-height: 1.15;
    text-align: center;
  }
  .as-header-center p, .as-header p, .header p, .header-sub {
    margin: 3px 0 0;
    color: #475569;
    font-size: 10.5px;
    font-weight: 500;
    font-style: normal;
    line-height: 1.3;
    text-align: center;
  }
  .as-header-spacer, .header .header-spacer {
    display: none;
  }
  .as-sec, .sec {
    background: var(--as-accent);
    color: #ffffff;
    font-weight: 700;
    font-size: 9.5px;
    padding: 4px 8px;
    margin: 8px 0 0;
    text-transform: uppercase;
    letter-spacing: 0.45px;
    break-after: avoid;
    page-break-after: avoid;
    border-radius: 0;
  }
  .as-sub, .sub, .as-block-label, .ne-block-label {
    background: var(--as-sub-bg);
    color: #ffffff;
    font-size: 8.5px;
    font-weight: 700;
    text-transform: uppercase;
    padding: 3px 8px;
    margin-top: 6px;
    letter-spacing: 0.35px;
    break-after: avoid;
    page-break-after: avoid;
  }
  .as-grid, .grid, .ne-sv-grid {
    display: grid;
    gap: 0;
    border: 1px solid var(--as-accent);
    border-top: none;
    background: #ffffff;
  }
  .g2, .as-g2 { grid-template-columns: repeat(2, 1fr); }
  .g3, .as-g3 { grid-template-columns: repeat(3, 1fr); }
  .g4, .as-g4, .as-sv, .ne-sv-grid { grid-template-columns: repeat(4, 1fr); }
  .g6, .as-g6 { grid-template-columns: repeat(6, 1fr); }
  .g8, .as-g8 { grid-template-columns: repeat(8, 1fr); }
  .as-span-2 { grid-column: span 2; }
  .as-span-3 { grid-column: span 3; }
  .as-span-full, .field.full { grid-column: 1 / -1; }
  .as-field, .field {
    display: flex;
    flex-direction: column;
    border-right: 1px solid var(--as-accent-border);
    border-bottom: 1px solid var(--as-accent-border);
    min-width: 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .as-grid .as-field.row-end { border-right: none; }
  .as-grid .as-field.row-last { border-bottom: none; }
  .as-field label, .field label {
    background: var(--as-accent-soft);
    color: var(--as-accent-ink);
    font-weight: 700;
    font-size: 7.8px;
    padding: 2.5px 6px;
    text-transform: uppercase;
    letter-spacing: 0.35px;
    border-bottom: 1px solid var(--as-accent-border);
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .as-field .val, .field .val {
    padding: 4px 6px;
    min-height: 20px;
    font-size: 10px;
    font-weight: 500;
    color: #0f172a;
    line-height: 1.3;
    word-break: break-word;
    white-space: pre-wrap;
  }
  .as-field .val.nowrap { white-space: nowrap; }
  .as-block-body, .ne-block-body {
    border: 1px solid var(--as-accent);
    border-top: none;
    padding: 6px 8px;
    background: #ffffff;
    font-size: 10px;
    line-height: 1.44;
    color: #0f172a;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .as-table {
    width: 100%;
    border-collapse: collapse;
    border: 1px solid var(--as-accent);
    border-top: none;
    font-size: 9.5px;
  }
  .as-table th {
    background: var(--as-accent-soft);
    color: var(--as-accent-ink);
    font-size: 7.8px;
    font-weight: 700;
    text-transform: uppercase;
    padding: 4px 7px;
    border-bottom: 1px solid var(--as-accent-border);
    border-right: 1px solid var(--as-accent-border);
    text-align: left;
    letter-spacing: 0.3px;
  }
  .as-table th:last-child, .as-table td:last-child { border-right: none; }
  .as-table td {
    padding: 4.5px 7px;
    border-bottom: 1px solid #e2e8f0;
    border-right: 1px solid #e2e8f0;
    color: #0f172a;
    vertical-align: top;
  }
  .as-firma-container {
    margin-top: 20px;
    margin-bottom: 12px;
    display: flex;
    justify-content: center;
    gap: 36px;
    text-align: center;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .firma-box {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0;
    border: 1px solid var(--as-accent);
    border-top: none;
    background: #ffffff;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .firma-col {
    padding: 8px 12px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .firma-col:first-child { border-right: 1px solid var(--as-accent-border); }
  .firma-col h4 {
    margin: 0 0 4px 0;
    font-size: 9.5px;
    color: var(--as-accent);
    text-transform: uppercase;
    font-weight: 800;
    border-bottom: 1px solid var(--as-accent-border);
    padding-bottom: 2px;
  }
  .firma-field { display: flex; flex-direction: column; margin-bottom: 2px; }
  .firma-field label { font-size: 7.8px; font-weight: 700; color: #64748b; text-transform: uppercase; display: block; }
  .firma-field .val { font-size: 10px; font-weight: 600; color: #0f172a; min-height: 16px; }
  .prognostico-box {
    border: 1px solid var(--as-accent);
    border-top: none;
    padding: 7px 10px;
    background: #f8fafc;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .prognostico-opts {
    display: flex;
    gap: 12px;
    align-items: center;
    flex-wrap: wrap;
    font-size: 10px;
    font-weight: 600;
  }
  .badge-prio {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 4px;
    font-weight: 700;
    font-size: 9.5px;
  }
  .as-firma-box {
    width: 240px;
    border-top: 1.5px solid var(--as-accent);
    padding-top: 5px;
    text-align: center;
  }
  .as-firma-name { font-size: 10px; font-weight: 700; color: #0f172a; line-height: 1.3; }
  .as-firma-meta { font-size: 8.8px; color: #475569; margin-top: 1.5px; line-height: 1.28; }
  .as-footer, .doc-footer-static, .msw-configurable-footer {
    margin-top: 12px;
    padding-top: 7px;
    border-top: 1.5px solid var(--as-accent);
    text-align: center;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .as-footer-name { font-size: 10px; font-weight: 800; color: var(--as-accent); text-transform: uppercase; letter-spacing: 0.3px; line-height: 1.3; }
  .as-footer-tagline { font-size: 9px; font-weight: 700; color: #0f172a; margin-top: 1px; line-height: 1.3; }
  .as-footer-contact { font-size: 8px; color: #64748b; margin-top: 2px; line-height: 1.3; }
  .as-prio {
    display: flex;
    gap: 22px;
    align-items: center;
    flex-wrap: wrap;
    background: #f8fafc;
    border: 1px solid var(--as-accent-border);
    border-top: none;
    padding: 7px 10px;
    font-weight: 700;
  }
  .row-sys {
    display: flex;
    border: 1px solid var(--as-accent);
    border-top: none;
    background: #ffffff;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .row-sys .lab {
    width: 135px;
    flex-shrink: 0;
    background: var(--as-accent-soft);
    color: var(--as-accent-ink);
    font-weight: 700;
    font-size: 8.5px;
    padding: 5px 7px;
    border-right: 1px solid var(--as-accent-border);
    display: flex;
    align-items: center;
    text-transform: uppercase;
  }
  .row-sys .cont {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .row-sys .checks {
    padding: 3px 6px;
    background: #fffbeb;
    font-size: 9.5px;
    border-bottom: 1px solid var(--as-accent-border);
    display: flex;
    flex-wrap: wrap;
    gap: 3px 8px;
    align-items: center;
  }
  .row-sys .detail {
    padding: 4px 6px;
    min-height: 20px;
    font-size: 9.8px;
    white-space: pre-wrap;
    color: #0f172a;
    line-height: 1.3;
  }
  @media print {
    @page {
      size: letter portrait;
      margin: ${pageMargin};
    }
    html, body {
      background: #ffffff !important;
      color: #0f172a !important;
      margin: 0 !important;
      padding: 0 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      font-family: var(--as-font) !important;
    }
    .doc-container, .as-doc-shell, .as-doc, .hc-sheet, #print-area, .wrap {
      max-width: 100% !important;
      width: 100% !important;
      box-shadow: none !important;
      padding: 0 !important;
      margin: 0 !important;
      border: none !important;
      background: #fff !important;
    }
    .no-print, .bar, .print-toolbar-container, .print-alert-box, button:not(.keep-print) {
      display: none !important;
    }
    .as-g2, .grid.g2, .g2 { display: grid !important; grid-template-columns: 1fr 1fr !important; }
    .as-g3, .grid.g3, .g3 { display: grid !important; grid-template-columns: 1fr 1fr 1fr !important; }
    .as-g4, .grid.g4, .g4 { display: grid !important; grid-template-columns: 1fr 1fr 1fr 1fr !important; }
    .as-g6, .grid.g6, .g6 { display: grid !important; grid-template-columns: repeat(6, 1fr) !important; }
    .as-g8, .grid.g8, .g8 { display: grid !important; grid-template-columns: repeat(8, 1fr) !important; }
    .as-sv, .ne-sv-grid { display: grid !important; grid-template-columns: repeat(4, 1fr) !important; }
    .as-header, .header {
      border-bottom-color: var(--as-accent) !important;
    }
    .as-header-center h2, .as-header h2, .header h2, .ne-title {
      color: var(--as-accent) !important;
    }
    .as-header-logo img, .as-header img, .header .logo-box img, .msw-print-logo {
      height: var(--as-logo-max-h, 64px) !important;
      max-height: var(--as-logo-max-h, 64px) !important;
      max-width: min(340px, 100%, calc(var(--as-logo-max-h, 64px) * 4.2)) !important;
      width: auto !important;
    }
    .as-sec, .sec {
      background: var(--as-accent) !important;
      color: #fff !important;
      break-after: avoid !important;
      page-break-after: avoid !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .as-sub, .sub, .as-block-label, .ne-block-label {
      background: var(--as-sub-bg) !important;
      color: #fff !important;
      break-after: avoid !important;
      page-break-after: avoid !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .as-field label, .field label, .as-table th, .row-sys .lab {
      background: var(--as-accent-soft) !important;
      color: var(--as-accent-ink) !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .as-grid, .grid, .ne-sv-grid, table {
      break-inside: auto !important;
      page-break-inside: auto !important;
      border-color: var(--as-accent) !important;
    }
    .as-field, .field, .row-sys, .as-firma-container, .as-firma-box, .as-footer, .doc-footer-static, .msw-configurable-footer, tr {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }
    .as-footer, .doc-footer-static, .msw-configurable-footer {
      border-top-color: var(--as-accent) !important;
    }
  }
  /* Modo Compacto (1 Página opcional, preservando cajas y color del hospital) */
  body.tpl-compacto .as-header, .tpl-compacto .as-header, body.tpl-compacto .header { padding-bottom: 4px !important; margin-bottom: 5px !important; }
  body.tpl-compacto:not(.logo-size-custom) .as-header img, .tpl-compacto:not(.logo-size-custom) .as-header img, body.tpl-compacto:not(.logo-size-custom) .header .logo-box img, body.tpl-compacto:not(.logo-size-custom) .msw-print-logo { height: calc(var(--as-logo-max-h, 64px) * 0.72) !important; max-height: calc(var(--as-logo-max-h, 64px) * 0.72) !important; }
  body.tpl-compacto .as-header h2, .tpl-compacto .as-header h2, body.tpl-compacto .header h2 { font-size: 13px !important; }
  body.tpl-compacto .as-sec, .tpl-compacto .as-sec, body.tpl-compacto .sec { font-size: 8pt !important; padding: 2px 5px !important; margin-top: 4px !important; }
  body.tpl-compacto .as-field label, .tpl-compacto .as-field label, body.tpl-compacto .field label { font-size: 6.5pt !important; padding: 1.5px 4px !important; }
  body.tpl-compacto .as-field .val, .tpl-compacto .val, .tpl-compacto .as-block-body, body.tpl-compacto .ne-block-body { font-size: 8.5pt !important; line-height: 1.25 !important; padding: 2.5px 5px !important; min-height: 15px !important; }
  body.tpl-compacto .doc-container, body.tpl-compacto .as-doc-shell, body.tpl-compacto .wrap { padding: 10px 14px !important; }
  ${extraCss || ''}
`;
}

export const AS_PRINT_CSS = buildAsPrintCss();

export function asField(
  label: string,
  value?: string | number | null,
  fieldKey?: string,
  extraClasses = '',
): string {
  const v = value !== undefined && value !== null && String(value).trim() !== '' ? String(value) : '—';
  const fkAttr = fieldKey ? ` data-fk="${escapeHtml(fieldKey)}"` : '';
  const cls = extraClasses ? `as-field ${extraClasses}` : 'as-field';
  return `<div class="${cls}"><label>${escapeHtml(label)}</label><div class="val"${fkAttr}>${escapeHtml(v)}</div></div>`;
}

export function asBlock(label: string, value?: string | number | null, blockId?: string, fieldKey?: string): string {
  const v = value !== undefined && value !== null && String(value).trim() !== '' ? String(value) : '—';
  const bId = blockId ? escapeHtml(blockId) : 'bloque_narrativo';
  const fk = fieldKey ? escapeHtml(fieldKey) : bId;
  return `<div class="as-sec" data-block="${bId}">${escapeHtml(label)}</div><div class="as-block-body editable-clinical-data" data-block="${bId}" data-fk="${fk}">${escapeHtml(v)}</div>`;
}

export function asHeader(title: string): string {
  const b = resolveActivePrintBranding();
  const inst = clinicalInstitutionService.getActiveInstitution();
  const logo = b.logoUrl || (b.isFlagship ? inst.logoUrl || HOSPITAL_LOGO_BASE64 : '');
  const name = (b.name || (b.isFlagship ? inst.name || HOSPITAL_NAME : '')).trim();
  const rawTag = (b.subtitle || inst.tagline || '').trim();
  const tagline = /^expediente\s+cl[ií]nico\s+oficial$/i.test(rawTag) ? '' : rawTag;
  const topSpacer = buildConfigurableTopMarginHtml(b);
  const watermark = buildConfigurableWatermarkHtml(b);
  const layoutCls =
    b.headerLayout === 'centered'
      ? ' as-header-centered'
      : b.headerLayout === 'classic'
        ? ' as-header-classic'
        : '';

  let subtitleLine = '';
  if (!b.isPreprinted) {
    subtitleLine = [name, tagline].filter(Boolean).join(' — ');
    if (b.clues && !subtitleLine.toUpperCase().includes('CLUES')) {
      subtitleLine = `${subtitleLine ? `${subtitleLine} · ` : ''}CLUES: ${b.clues}`;
    }
  }

  const logoImg =
    !b.isPreprinted && b.showLogo && logo
      ? `<img src="${escapeHtml(logo)}" alt="${escapeHtml(name || 'Institución')}" />`
      : '';

  return `${watermark}${topSpacer}<div class="as-header${layoutCls}" data-block="header_institucional"><div class="as-header-logo">${logoImg}</div><div class="as-header-center"><h2>${escapeHtml(title.toUpperCase())}</h2>${subtitleLine ? `<p>${escapeHtml(subtitleLine)}</p>` : ''}</div><div class="as-header-spacer"></div></div>`;
}

export function asFooter(): string {
  const b = resolveActivePrintBranding();
  const footerHtml = buildConfigurableFooterHtml({ branding: b });
  return footerHtml ? `<div data-block="pie_pagina">${footerHtml}</div>` : '';
}

export function asPatientId(patient: Patient): string {
  const rawSex = String(patient.sexo || (patient.acheSwift?.data?.genero as string) || '').trim();
  const lowSex = rawSex.toLowerCase();
  const sexo =
    lowSex === 'm' || lowSex === 'masc' || lowSex === 'masculino' || lowSex === 'hombre'
      ? 'Masculino'
      : lowSex === 'f' || lowSex === 'fem' || lowSex === 'femenino' || lowSex === 'mujer'
        ? 'Femenino'
        : rawSex || '—';
  const parts = clinicalNameParts(patient);
  const apPaterno = parts.apellidoPaterno || '—';
  const apMaterno = parts.apellidoMaterno || '—';
  const nombres = parts.nombres || patient.nombre || '—';
  const cama =
    patient.camaLabel ||
    patient.habitacion ||
    (patient.acheSwift?.data?.ne_cuarto as string) ||
    (patient.isAmbulatorio ? 'Ambulatorio' : 'Hospitalización');
  const fecha = formatPrintDateYYYYMMDD(
    patient.fechaIngreso || (patient.acheSwift?.data?.fecha_hc as string) || (patient.acheSwift?.data?.ne_fecha as string),
    patient.createdAt,
  );
  const hora = formatPrintHour24(
    patient.horaRecepcion || (patient.acheSwift?.data?.ne_hora as string),
    patient.fechaIngreso || patient.createdAt,
  );
  const cleanFolio = sanitizePrintFolio(patient);

  const alergias =
    (typeof patient.historiaClinicaNom004?.alergias === 'string' && patient.historiaClinicaNom004.alergias.trim()) ||
    (typeof patient.alergias === 'string' && patient.alergias.trim()) ||
    (typeof patient.acheSwift?.data?.alergias_lista === 'string' && String(patient.acheSwift.data.alergias_lista).trim()) ||
    '';

  const tieneAlergias =
    alergias &&
    !alergias.toLowerCase().includes('negad') &&
    !alergias.toLowerCase().includes('ningun') &&
    !alergias.toLowerCase().includes('sin alergias');

  const allergyBanner = tieneAlergias
    ? `<div style="background:#fee2e2;border:1px solid #f87171;color:#991b1b;padding:3px 8px;font-size:8.5px;font-weight:800;text-transform:uppercase;margin-top:2px;" data-block="alergias_banner" data-fk="alergias">
         ALERGIAS REPORTADAS: ${escapeHtml(alergias)}
       </div>`
    : '';

  return `<div class="as-sec" data-block="identificacion_paciente">IDENTIFICACIÓN DEL PACIENTE</div>
    <div class="as-grid as-g6" data-block="identificacion_paciente">
      ${asField('APELLIDO PATERNO', apPaterno, 'apellido_paterno', 'as-span-2')}
      ${asField('APELLIDO MATERNO', apMaterno, 'apellido_materno', 'as-span-2')}
      ${asField('NOMBRE(S)', nombres, 'nombres', 'as-span-2 row-end')}
      ${asField('FOLIO', cleanFolio, 'folio', 'row-last')}
      ${asField('FECHA', fecha, 'fecha', 'row-last')}
      ${asField('HORA', hora, 'hora', 'row-last')}
      ${asField('EDAD', ageLabel(patient), 'edad', 'row-last')}
      ${asField('SEXO', sexo, 'sexo', 'row-last')}
      ${asField('CAMA / UBICACIÓN', cama, 'cama', 'row-last row-end')}
    </div>
    ${allergyBanner}`;
}

export function asVitals(patient: Patient): string {
  const sv = patient.signosVitales || {};
  const acheData = (patient.acheSwift?.data as Record<string, unknown>) || {};
  const soma = parseNotaFromPatient(patient.historiaClinicaNom004).somatometria || {};
  return `<div class="as-sec" data-block="signos_vitales">SIGNOS VITALES Y SOMATOMETRÍA</div>
    <div class="as-grid as-g4" data-block="signos_vitales">
      ${asField('PESO', formatPrintVital(soma.peso ?? acheData.peso ?? sv.peso, 'kg'), 'peso')}
      ${asField('TALLA', formatPrintVital(soma.talla ?? acheData.talla ?? sv.talla, 'cm'), 'talla')}
      ${asField('IMC', formatPrintVital(soma.imc ?? acheData.imc, 'kg/m²'), 'imc')}
      ${asField('T/A', formatPrintVital(sv.ta ?? acheData.pa, 'mmHg'), 'pa', 'row-end')}
      ${asField('FC', formatPrintVital(sv.fc ?? acheData.fc, 'lpm'), 'fc', 'row-last')}
      ${asField('FR', formatPrintVital(sv.fr ?? acheData.fr, 'rpm'), 'fr', 'row-last')}
      ${asField('TEMP', formatPrintVital(sv.temp ?? acheData.temp, '°C'), 'temp', 'row-last')}
      ${asField('SPO2', formatPrintVital(sv.satO2 ?? acheData.sato2, '%'), 'sato2', 'row-last row-end')}
    </div>`;
}

export function asPhysicianSignature(
  profile?: PrintPhysicianProfile | { nombre?: string; cedulaProfesional?: string; especialidad?: string } | null,
  label = '',
): string {
  const nombre = (profile?.nombre || '').trim();
  if (!nombre) return '';
  const cedula = profile?.cedulaProfesional?.trim() ? `Cédula Profesional: ${escapeHtml(profile.cedulaProfesional.trim())}` : '';
  const espRaw = (profile?.especialidad || '').trim();
  const esp = espRaw && !/^m[eé]dic[oa]\s+general(?:\s*\/\s*urgencias)?$/i.test(espRaw) && !/^medicina\s+general(?:\s*\/\s*urgencias)?$/i.test(espRaw)
    ? escapeHtml(espRaw)
    : '';

  return `<div class="as-firma-container" data-block="firmas_medicas">
    <div class="as-firma-box" data-block="firma_box_1">
      <div class="as-firma-name" data-fk="firma_nombre">${escapeHtml(nombre)}</div>
      ${cedula ? `<div class="as-firma-meta" data-fk="firma_cedula">${cedula}</div>` : ''}
      ${esp ? `<div class="as-firma-meta" data-fk="firma_especialidad">${esp}</div>` : ''}
      ${label ? `<div class="as-firma-meta" data-fk="firma_rol" style="font-size:8px;color:#94a3b8;margin-top:3px;">${escapeHtml(label)}</div>` : ''}
    </div>
  </div>`;
}

export const ACHE_NATIVE_SHEET_EXTRA_CSS = `
  .as-doc .as-sv-wrap { display: flex; align-items: center; position: relative; width: 100%; }
  .as-doc .as-sv-wrap .as-val { padding-right: 36px; }
  .as-doc .as-sv-suffix { position: absolute; right: 6px; font-size: 9.5px; font-weight: 700; color: #64748b; pointer-events: none; text-transform: none; }
  .as-doc .as-go-na-badge { display: inline-block; margin-left: 8px; padding: 1.5px 7px; background: #fef3c7; color: #92400e; border: 1px solid #fde68a; border-radius: 4px; font-size: 9px; font-weight: 700; text-transform: none; vertical-align: middle; }
  .as-doc .as-row-sys { display: grid; grid-template-columns: 150px 1fr; border: 1px solid var(--as-accent); border-top: none; break-inside: avoid; page-break-inside: avoid; }
  .as-doc .as-sys-lab { background: var(--as-accent-soft); font-weight: 700; font-size: 8.8px; padding: 5px 7px; display: flex; align-items: center; border-right: 1px solid var(--as-accent-border); color: var(--as-accent-ink); text-transform: uppercase; }
  .as-doc .as-sys-cont { background: #ffffff; padding: 4px 7px; display: flex; flex-direction: column; gap: 3px; }
  .as-doc .as-sys-checks { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; font-size: 9.5px; color: #334155; padding-bottom: 2px; border-bottom: 1px dashed #cbd5e1; background: #fffbeb; padding: 2px 5px; }
  .as-doc .as-sys-checks label { display: inline-flex; align-items: center; gap: 4px; background: none !important; color: #0f172a !important; text-transform: none !important; border: none !important; padding: 0 !important; }
  .as-doc .as-sys-textarea { background: transparent !important; font-size: 10px; min-height: 20px; padding: 2px 0; }
  .as-doc .as-prognostico-box { display: flex; flex-direction: column; gap: 6px; border: 1px solid var(--as-accent); border-top: none; padding: 6px 10px; background: #f8fafc; }
  select, .as-select-screen { display: none !important; }
  .as-select-print, .print-val { display: block !important; }
  input:disabled, textarea:disabled, select:disabled {
    opacity: 1 !important;
    color: #0f172a !important;
    -webkit-text-fill-color: #0f172a !important;
    background: transparent !important;
    border: none !important;
  }
  textarea {
    height: auto !important;
    max-height: none !important;
    overflow: visible !important;
    white-space: pre-wrap !important;
  }
`;

export function asEntitySignatureBox(opts: {
  medNombre?: string;
  medCedula?: string;
  medEspecialidad?: string;
  medUniversidad?: string;
  medFecha?: string;
  estabOverride?: string;
  domOverride?: string;
  cluesOverride?: string;
}): string {
  const b = resolveActivePrintBranding();
  const activeInst = clinicalInstitutionService.getActiveInstitution();
  const fallbackName = b.isFlagship ? activeInst.name || HOSPITAL_NAME : activeInst.name || '';
  const instName = String(opts.estabOverride || b.name || fallbackName || '').trim() || '—';
  const instAddress = String(opts.domOverride || b.address || activeInst.address || '').trim() || '—';
  const instClues = String(opts.cluesOverride || b.clues || (activeInst as any).clues || '').trim();
  return `<div class="firma-box" data-block="medico_establecimiento">
    <div class="firma-col">
      <h4>DATOS DEL MÉDICO</h4>
      <div class="firma-field">
        <label>Nombre completo</label>
        <div class="val" data-fk="med_nombre">${escapeHtml(opts.medNombre || '—')}</div>
      </div>
      <div class="firma-field">
        <label>Cédula profesional</label>
        <div class="val" data-fk="med_cedula">${escapeHtml(opts.medCedula || '—')}</div>
      </div>
      ${
        opts.medUniversidad
          ? `<div class="firma-field">
        <label>Universidad de egreso</label>
        <div class="val">${escapeHtml(opts.medUniversidad)}</div>
      </div>`
          : ''
      }
      <div class="firma-field">
        <label>Especialidad / Carácter</label>
        <div class="val" data-fk="med_caracter">${escapeHtml(opts.medEspecialidad || '—')}</div>
      </div>
      <div class="firma-field" style="margin-top:10px;text-align:center;">
        <label>Firma autógrafa</label>
        <div class="val" style="border-bottom:1px solid #94a3b8;width:180px;height:22px;margin:6px auto 0;"></div>
      </div>
    </div>
    <div class="firma-col">
      <h4>DATOS DEL ESTABLECIMIENTO</h4>
      ${
        opts.medFecha
          ? `<div class="firma-field">
        <label>Fecha y hora de elaboración</label>
        <div class="val">${escapeHtml(opts.medFecha)}</div>
      </div>`
          : ''
      }
      <div class="firma-field">
        <label>Establecimiento</label>
        <div class="val" data-fk="med_estab">${escapeHtml(instName)}</div>
      </div>
      ${
        instClues
          ? `<div class="firma-field">
        <label>Clave CLUES</label>
        <div class="val" data-fk="med_clues">${escapeHtml(instClues)}</div>
      </div>`
          : ''
      }
      <div class="firma-field">
        <label>Domicilio del establecimiento</label>
        <div class="val" data-fk="med_dom">${escapeHtml(instAddress)}</div>
      </div>
      <div class="firma-field" style="margin-top:10px;">
        <label>Sello institucional</label>
        <div class="val" style="border:1px dashed #cbd5e1;height:32px;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:9px;"></div>
      </div>
    </div>
  </div>`;
}

export interface OpenAsDocWinOptions {
  patientId?: string;
  patientNombre?: string;
  patient?: Patient | null;
  aseguradora?: any;
  fecha?: any;
  subType?: string | null;
  exportDocName?: string;
  docType?: string;
  institutionId?: string;
  createdAt?: number;
  extraCss?: string;
  autoPrint?: boolean;
  enableInlineEdit?: boolean;
  rehydrateFormControls?: boolean;
  width?: number;
  height?: number;
}

export function openAsDocWin(
  title: string,
  body: string,
  options?: OpenAsDocWinOptions,
): Window | null {
  const b = resolveActivePrintBranding(options?.institutionId);
  const inst = clinicalInstitutionService.getActiveInstitution();
  const instId = options?.institutionId || b.cfg.tenantId || inst.id || 'mediswift-flagship';
  const pid = options?.patientId || '';
  const dt = options?.docType || 'general';
  const enableEdit = options?.enableInlineEdit !== false;
  const initialFolioRaw = String(
    (options?.patient as any)?.folio ||
      (((options?.patient as any)?.folioPrefijo || '') + ((options?.patient as any)?.folioNumero || '')) ||
      '',
  ).trim();
  const rawCreated = options?.createdAt;
  let createdAtMs = Date.now();
  if (typeof rawCreated === 'number' && !isNaN(rawCreated) && rawCreated > 1577836800000) {
    createdAtMs = rawCreated;
  } else if (typeof rawCreated === 'string' && (rawCreated as string).trim() && !/^\d{1,9}$/.test((rawCreated as string).trim())) {
    const parsed = new Date(rawCreated as string).getTime();
    if (!isNaN(parsed) && parsed > 1577836800000) {
      createdAtMs = parsed;
    }
  }

  // Extraer nombre de paciente si viene en el título tipo "Documento — Juan Pérez"
  let fallbackPatientName = '';
  if (title && (title.includes('—') || title.includes('-'))) {
    const parts = title.split(/[—-]/);
    if (parts.length > 1) {
      fallbackPatientName = parts[parts.length - 1].trim();
    }
  }

  const resolvedExportName = options?.exportDocName || buildClinicalDocTitle({
    docType: dt,
    subType: options?.subType,
    aseguradora: resolvePatientInsurerForFileName(options?.patient, undefined, options?.aseguradora),
    patientNombre: options?.patientNombre || (options?.patient as any)?.nombre || fallbackPatientName,
    patient: options?.patient as any,
    fecha: options?.fecha || createdAtMs,
    createdAt: createdAtMs,
  });

  const docWindowTitle = resolvedExportName || title;
  const winFaviconHref =
    String((b as { faviconUrl?: string }).faviconUrl || b.logoUrl || '').trim() ||
    (typeof document !== 'undefined'
      ? document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.getAttribute('href') || ''
      : '');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  ${winFaviconHref ? `<link rel="icon" href="${escapeHtml(winFaviconHref)}">` : ''}
  <title>${escapeHtml(docWindowTitle)}</title>
  <style>
    ${buildAsPrintCss(b, options?.extraCss)}
    .editing-active [data-fk],
    .editing-active .editable-clinical-data {
      outline: 1.5px dashed #0284c7 !important;
      background-color: rgba(2, 132, 199, 0.07) !important;
      border-radius: 3px !important;
      cursor: text !important;
      min-height: 18px;
      padding: 2px 5px !important;
      transition: all 0.15s ease;
    }
    .editing-active [data-fk]:focus,
    .editing-active .editable-clinical-data:focus {
      outline: 2px solid #0284c7 !important;
      background-color: rgba(2, 132, 199, 0.14) !important;
      box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.2) !important;
    }
    .as-intercalated-note {
      margin: 10px 0;
      padding: 8px 12px;
      background: #fffbeb;
      border-left: 3.5px solid #f59e0b;
      border-radius: 2px;
      font-size: 10px;
      line-height: 1.4;
      color: #78350f;
    }
    .as-intercalated-note .note-header {
      font-weight: 800;
      font-size: 8.5px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin-bottom: 3px;
      color: #b45309;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .as-intercalated-note .note-content {
      color: #451a03;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .force-page-break {
      break-before: page !important;
      page-break-before: always !important;
    }
    .print-overlay-subbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding-top: 8px;
      margin-top: 8px;
      border-top: 1px solid #334155;
      font-size: 11px;
    }
    .row-sys {
    display: flex;
    border: 1px solid var(--as-accent);
    border-top: none;
    background: #ffffff;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .row-sys .lab {
    width: 135px;
    flex-shrink: 0;
    background: var(--as-accent-soft);
    color: var(--as-accent-ink);
    font-weight: 700;
    font-size: 8.5px;
    padding: 5px 7px;
    border-right: 1px solid var(--as-accent-border);
    display: flex;
    align-items: center;
    text-transform: uppercase;
  }
  .row-sys .cont {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .row-sys .checks {
    padding: 3px 6px;
    background: #fffbeb;
    font-size: 9.5px;
    border-bottom: 1px solid var(--as-accent-border);
    display: flex;
    flex-wrap: wrap;
    gap: 3px 8px;
    align-items: center;
  }
  .row-sys .detail {
    padding: 4px 6px;
    min-height: 20px;
    font-size: 9.8px;
    white-space: pre-wrap;
    color: #0f172a;
    line-height: 1.3;
  }
  @media print {
      .print-toolbar-container, .print-alert-box, .no-print {
        display: none !important;
      }
      .editing-active [data-fk],
      .editing-active .editable-clinical-data {
        outline: none !important;
        background: transparent !important;
        padding: 0 !important;
        box-shadow: none !important;
      }
    }
  </style>
</head>
<body>
  <div class="no-print print-toolbar-container" style="position:sticky;top:0;z-index:9999;background:#0f172a;color:#f8fafc;padding:10px 16px;max-width:820px;margin:12px auto 14px;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.25);font-family:-apple-system,BlinkMacSystemFont,sans-serif;">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
      <div style="display:flex;align-items:center;gap:8px;min-width:0;">
        <span style="background:#0284c7;color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:4px;text-transform:uppercase;letter-spacing:.5px;">Documento Oficial</span>
        <strong style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(title)}</strong>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
        ${enableEdit ? `
        <div id="nom004TimerContainer" style="display:flex;align-items:center;gap:6px;background:#1e293b;border:1px solid #334155;padding:4px 9px;border-radius:6px;font-size:11px;font-family:monospace;">
          <span style="color:#94a3b8;">Tiempo de edición:</span>
          <span id="countdownTimer" style="color:#38bdf8;font-weight:800;">30:00</span>
        </div>
        <button type="button" id="toggleEditBtn" onclick="toggleDocumentEditing()" style="background:#1e293b;color:#38bdf8;border:1px solid #38bdf8;padding:6px 12px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;">
          Desbloquear y Editar
        </button>` : ''}
        <button type="button" onclick="window.print()" style="background:#0ea5e9;color:#fff;border:none;padding:6px 14px;border-radius:6px;font-size:12px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">
          Imprimir / Guardar PDF
        </button>
        <button type="button" onclick="window.close()" style="background:#334155;color:#e2e8f0;border:none;padding:6px 11px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">
          Cerrar
        </button>
      </div>
    </div>
    <div class="print-overlay-subbar">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="color:#94a3b8;font-weight:700;">Ajustes del documento:</span>
        ${enableEdit ? `<button type="button" onclick="insertIntercalatedNotePrompt()" style="background:#1e293b;color:#94a3b8;border:1px solid #475569;border-radius:4px;padding:3px 8px;font-size:11px;cursor:pointer;font-weight:600;">+ Nota aclaratoria</button>` : ''}
        <button type="button" onclick="toggleBlockPageBreakPrompt()" style="background:#1e293b;color:#94a3b8;border:1px solid #475569;border-radius:4px;padding:3px 8px;font-size:11px;cursor:pointer;font-weight:600;">Salto de Página</button>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <label for="printFolioInput" style="color:#94a3b8;font-weight:600;">Folio:</label>
        <input id="printFolioInput" type="text" value="${escapeHtml(initialFolioRaw)}" placeholder="Sin folio" autocomplete="off" onkeydown="if(event.key==='Enter'){event.preventDefault();applyPrintFolioChange();}" style="background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:4px;padding:2px 7px;font-size:11px;font-weight:700;width:118px;font-family:ui-monospace,monospace;" />
        <button type="button" onclick="applyPrintFolioChange()" style="background:#1e293b;color:#94a3b8;border:1px solid #475569;border-radius:4px;padding:3px 8px;font-size:11px;cursor:pointer;font-weight:600;" title="Actualizar folio en este documento y en el expediente">Aplicar folio</button>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <label style="color:#94a3b8;font-weight:600;">Densidad:</label>
        <select id="templatePresetSelect" onchange="applyTemplatePreset(this.value)" style="background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:4px;padding:2px 6px;font-size:11px;font-weight:600;">
          <option value="oficial" selected>Estándar Oficial</option>
          <option value="compacto">Compacto (1 Página)</option>
        </select>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <label style="color:#94a3b8;font-weight:600;">Margen Carta:</label>
        <select id="marginPresetSelect" onchange="applyMarginPreset(this.value)" style="background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:4px;padding:2px 6px;font-size:11px;font-weight:600;">
          <option value="normal" selected>Normal (12 mm)</option>
          <option value="compact">Compacto (8 mm)</option>
          <option value="narrow">Estrecho (5 mm)</option>
        </select>
      </div>
    </div>
  </div>

  <div id="saveAlert" style="display:none;background:#ecfdf5;border:1px solid #10b981;color:#065f46;padding:8px 14px;border-radius:6px;font-size:11.5px;font-weight:700;margin-bottom:12px;" class="no-print">
    Guardado.
  </div>

  <div class="doc-container">
    ${body}
  </div>

  <script>
    var isEditing = false;
    var docTimestamp = ${createdAtMs};
    var GRACE_PERIOD_MS = 30 * 60 * 1000;
    var patientId = '${escapeHtml(pid)}';
    var docType = '${escapeHtml(dt)}';
    var instId = '${escapeHtml(instId)}';
    var pageBreaksList = [];
    var intercalatedNotesList = [];
    var activeMargin = 'normal';

    function updateGraceTimer() {
      var elapsed = Date.now() - docTimestamp;
      var remaining = GRACE_PERIOD_MS - elapsed;
      var timerEl = document.getElementById('countdownTimer');
      var timerContainer = document.getElementById('nom004TimerContainer');
      var editBtn = document.getElementById('toggleEditBtn');

      if (remaining <= 0) {
        if (timerEl) timerEl.innerText = '00:00 (Sellado)';
        if (timerContainer) {
          timerContainer.style.background = '#450a0a';
          timerContainer.style.borderColor = '#ef4444';
          timerContainer.innerHTML = '<span style="color:#fca5a5;font-weight:700;">Sellado (>30 min)</span>';
        }
        if (editBtn) {
          editBtn.disabled = true;
          editBtn.style.opacity = '0.5';
          editBtn.style.cursor = 'not-allowed';
          editBtn.innerHTML = 'Sellado (>30m)';
        }
        if (isEditing) toggleDocumentEditing(true);
        return false;
      }

      var mins = Math.floor(remaining / 60000);
      var secs = Math.floor((remaining % 60000) / 1000);
      if (timerEl) timerEl.innerText = (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
      return true;
    }
    setInterval(updateGraceTimer, 1000);
    setTimeout(updateGraceTimer, 10);

    function applyTemplatePreset(preset) {
      preset = preset === 'compacto' ? 'compacto' : 'oficial';
      document.body.classList.remove('tpl-clasico', 'tpl-editorial', 'tpl-compacto');
      if (preset === 'compacto') {
        document.body.classList.add('tpl-compacto');
      }
      try {
        localStorage.setItem('ms:v2:' + instId + ':print_density', preset);
      } catch(e) {}
    }

    function applyPrintLogoSize(rawPx, persist) {
      var val = Math.round(Number(rawPx) || ${b.logoHeightPx});
      if (!isFinite(val)) val = 64;
      val = Math.min(Math.max(val, 28), 160);
      document.documentElement.style.setProperty('--as-logo-max-h', val + 'px');
      if (persist) {
        document.body.classList.add('logo-size-custom');
      }
      document.querySelectorAll('.msw-print-logo, .as-header-logo img, .as-header img, .header .logo-box img, .header img').forEach(function(img) {
        img.style.setProperty('height', val + 'px', 'important');
        img.style.setProperty('max-height', val + 'px', 'important');
        img.style.setProperty('max-width', Math.min(340, Math.round(val * 4.2)) + 'px', 'important');
        img.style.setProperty('width', 'auto', 'important');
      });
      var rng = document.getElementById('printLogoSizeRange');
      if (rng) rng.value = String(val);
      var lbl = document.getElementById('printLogoSizeValue');
      if (lbl) lbl.textContent = val + 'px';
      if (persist) {
        try {
          localStorage.setItem('ms:v2:' + instId + ':print_logo_height', String(val));
          var printCfgKey = 'mediswift_print_config_' + instId;
          var rawPrintCfg = localStorage.getItem(printCfgKey);
          if (rawPrintCfg) {
            var parsedPrintCfg = JSON.parse(rawPrintCfg);
            if (parsedPrintCfg && typeof parsedPrintCfg === 'object') {
              parsedPrintCfg.logoHeightPx = val;
              localStorage.setItem(printCfgKey, JSON.stringify(parsedPrintCfg));
            }
          }
          var fmtKey = 'ms:v2:' + instId + ':format_settings';
          var rawFmt = localStorage.getItem(fmtKey);
          if (rawFmt) {
            var parsedFmt = JSON.parse(rawFmt);
            if (parsedFmt && typeof parsedFmt === 'object') {
              parsedFmt.logoHeight = val;
              localStorage.setItem(fmtKey, JSON.stringify(parsedFmt));
            }
          }
        } catch (e) {}
        try {
          if (window.opener && !window.opener.closed) {
            window.opener.postMessage({
              type: 'MEDISWIFT_PRINT_LOGO_SIZE_UPDATED',
              clinicId: instId,
              logoHeightPx: val
            }, window.location.origin);
          }
        } catch (eOpener) {}
      }
    }

    function stepPrintLogoSize(delta) {
      var rng = document.getElementById('printLogoSizeRange');
      var cur = rng ? Number(rng.value) : ${b.logoHeightPx};
      applyPrintLogoSize(cur + delta, true);
    }

    function initPrintSuite() {
      var preferredTemplate = 'oficial';
      try {
        var saved = localStorage.getItem('ms:v2:' + instId + ':print_density');
        if (saved === 'compacto') preferredTemplate = 'compacto';
      } catch(e) {}
      applyTemplatePreset(preferredTemplate);
      var tplSelect = document.getElementById('templatePresetSelect');
      if (tplSelect) tplSelect.value = preferredTemplate;
      applyMarginPreset('${b.isCompact ? 'compact' : 'normal'}');
      try {
        var savedLogoH = Number(localStorage.getItem('ms:v2:' + instId + ':print_logo_height'));
        if (isFinite(savedLogoH) && savedLogoH >= 28 && savedLogoH <= 160) {
          document.body.classList.add('logo-size-custom');
          applyPrintLogoSize(savedLogoH, false);
        } else {
          applyPrintLogoSize(${b.logoHeightPx}, false);
        }
      } catch (eLogo) {
        applyPrintLogoSize(${b.logoHeightPx}, false);
      }
      detectInitialPrintFolio();
    }
    setTimeout(initPrintSuite, 20);

    function detectInitialPrintFolio() {
      var inp = document.getElementById('printFolioInput');
      if (!inp || inp.value.trim()) return;
      var found = '';
      var explicit = document.querySelector('[data-fk="folio"], [data-folio-target], .as-folio-val, [name="folio"]');
      if (explicit) {
        found = (explicit.tagName === 'INPUT' || explicit.tagName === 'TEXTAREA') ? (explicit.value || '') : (explicit.textContent || '');
        found = String(found).trim();
      }
      if (!found || found === '—' || found === '-') {
        var labels = document.querySelectorAll('.as-field .lbl, .as-field label, .field label, .id-item label, .meta-lbl, th, td');
        for (var i = 0; i < labels.length; i++) {
          var txt = String(labels[i].textContent || '').trim().toLowerCase();
          if (/^(folio|no\.?\s*expediente|n[úu]m\.?\s*expediente|expediente\s*\/\s*folio|folio\s*\/\s*expediente)\s*:?$/i.test(txt)) {
            var sib = labels[i].nextElementSibling;
            if (sib) {
              var val = (sib.tagName === 'INPUT' || sib.tagName === 'TEXTAREA') ? (sib.value || '') : (sib.textContent || '');
              val = String(val).trim();
              if (val && val !== '—' && val !== '-') { found = val; break; }
            }
          }
        }
      }
      if (found && found !== '—' && found !== '-') {
        inp.value = found;
      }
    }

    function applyPrintFolioChange() {
      var inp = document.getElementById('printFolioInput');
      if (!inp) return;
      var nextFolio = String(inp.value || '').trim().toUpperCase();
      inp.value = nextFolio;
      var displayVal = nextFolio || '—';

      document.querySelectorAll('[data-fk="folio"], [data-folio-target], .as-folio-val, [name="folio"], #print_folio_val').forEach(function(el) {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
          el.value = nextFolio;
          el.setAttribute('value', nextFolio);
        } else {
          el.textContent = displayVal;
        }
      });

      document.querySelectorAll('.as-field, .field, .id-item, tr').forEach(function(box) {
        var lbl = box.querySelector('.lbl, label, th, .meta-lbl');
        if (!lbl) return;
        var txt = String(lbl.textContent || '').trim().toLowerCase();
        if (/^(folio|no\.?\s*expediente|n[úu]m\.?\s*expediente|expediente\s*\/\s*folio|folio\s*\/\s*expediente)\s*:?$/i.test(txt)) {
          var target = box.querySelector('.val, input, .as-val, td:last-child, span:last-child');
          if (target && target !== lbl) {
            if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
              target.value = nextFolio;
              target.setAttribute('value', nextFolio);
            } else {
              target.textContent = displayVal;
            }
          }
        }
      });

      document.querySelectorAll('.as-header-meta, .as-doc-meta, .header-meta, .doc-meta, .as-folio-badge').forEach(function(el) {
        if (el.children.length === 0 && /folio\s*:/i.test(el.textContent || '')) {
          el.textContent = String(el.textContent || '').replace(/(folio\s*:\s*)([^|·\n]*)/i, '$1' + displayVal);
        }
      });

      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage({
            type: 'SWIFTS_PRINT_FOLIO_UPDATED',
            patientId: patientId,
            folio: nextFolio,
            docType: docType,
            clinicId: instId
          }, window.location.origin);
        }
      } catch (eOpener) {}

      var okBox = document.getElementById('saveAlert');
      if (okBox) {
        okBox.textContent = 'Folio actualizado en el formato de impresión: ' + displayVal;
        okBox.style.display = 'block';
        clearTimeout(window._folioToastTimer);
        window._folioToastTimer = setTimeout(function() {
          okBox.style.display = 'none';
        }, 3200);
      }
    }

    function toggleDocumentEditing(forceLock) {
      var canEdit = updateGraceTimer();
      var editBtn = document.getElementById('toggleEditBtn');
      if (forceLock || isEditing) {
        isEditing = false;
        document.body.classList.remove('editing-active');
        document.querySelectorAll('[data-fk], .editable-clinical-data, .as-block-body[data-block]').forEach(function(el) {
          el.contentEditable = 'false';
        });
        if (editBtn) {
          editBtn.innerHTML = 'Desbloquear y Editar';
          editBtn.style.background = '#1e293b';
          editBtn.style.color = '#38bdf8';
        }
        if (!forceLock) saveEditedContent();
      } else {
        if (!canEdit) {
          alert('Tiempo de edición concluido (30 min).');
          return;
        }
        isEditing = true;
        document.body.classList.add('editing-active');
        document.querySelectorAll('[data-fk], .editable-clinical-data, .as-block-body[data-block]').forEach(function(el) {
          el.contentEditable = 'true';
        });
        if (editBtn) {
          editBtn.innerHTML = 'Guardar';
          editBtn.style.background = '#059669';
          editBtn.style.color = '#ffffff';
        }
      }
    }

    function applyMarginPreset(preset) {
      activeMargin = preset || 'normal';
      var marginCss = '10mm 12mm 12mm 12mm';
      var docContainer = document.querySelector('.doc-container');
      if (preset === 'compact') {
        marginCss = '7mm 9mm 9mm 9mm';
        if (docContainer) docContainer.style.padding = '14px 18px';
      } else if (preset === 'narrow') {
        marginCss = '4mm 5mm 5mm 5mm';
        if (docContainer) docContainer.style.padding = '8px 12px';
      } else {
        if (docContainer) docContainer.style.padding = '22px 30px';
      }
      var styleEl = document.getElementById('dynamicPageMarginStyle');
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'dynamicPageMarginStyle';
        document.head.appendChild(styleEl);
      }
      styleEl.textContent = '@media print { @page { size: letter portrait; margin: ' + marginCss + ' !important; } }';
    }

    function escHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function insertIntercalatedNotePrompt() {
      var text = prompt('Escriba la nota aclaratoria:');
      if (!text || !text.trim()) return;
      var cleanText = text.trim();
      var nowIso = new Date().toISOString();
      var nid = 'note_' + Date.now();
      intercalatedNotesList.push({ id: nid, text: cleanText, createdAt: nowIso, afterFieldId: 'general' });

      var div = document.createElement('div');
      div.className = 'as-intercalated-note';
      div.setAttribute('data-note-id', nid);
      div.innerHTML = '<div class="note-header"><span>Nota aclaratoria</span><div style="display:flex;align-items:center;gap:8px;"><span>' + escHtml(nowIso.slice(0, 16).replace('T', ' ')) + '</span><button type="button" class="btn-del-note no-print" onclick="deleteIntercalatedNote(\\'' + escHtml(nid) + '\\')" style="background:#fee2e2;color:#991b1b;border:1px solid #f87171;border-radius:3px;font-size:9px;padding:1px 6px;cursor:pointer;font-weight:700;">Eliminar</button></div></div><div class="note-content" contenteditable="true">' + escHtml(cleanText) + '</div>';
      var firmaBox = document.querySelector('.as-firma-container') || document.querySelector('.as-signatures');
      if (firmaBox && firmaBox.parentNode) firmaBox.parentNode.insertBefore(div, firmaBox);
      else {
        var dc = document.querySelector('.doc-container') || document.body;
        dc.appendChild(div);
      }
    }

    function deleteIntercalatedNote(nid) {
      var el = document.querySelector('.as-intercalated-note[data-note-id="' + nid + '"]');
      if (el) el.remove();
      intercalatedNotesList = intercalatedNotesList.filter(function(n) { return n.id !== nid; });
    }

    function toggleBlockPageBreakPrompt() {
      var blocks = Array.from(document.querySelectorAll('.as-sec[data-block]'));
      if (!blocks.length) return;
      var listNames = blocks.map(function(b, idx) { return (idx + 1) + '. ' + (b.innerText || b.getAttribute('data-block')); }).join('\\n');
      var chosen = prompt('Seleccione la sección antes de la cual forzar Salto de Página:\\n' + listNames);
      var num = parseInt(chosen, 10);
      if (isNaN(num) || num < 1 || num > blocks.length) return;
      var target = blocks[num - 1];
      var bId = target.getAttribute('data-block');
      target.classList.toggle('force-page-break');
      if (target.classList.contains('force-page-break')) {
        if (pageBreaksList.indexOf(bId) === -1) pageBreaksList.push(bId);
      } else {
        pageBreaksList = pageBreaksList.filter(function(id) { return id !== bId; });
      }
    }

    function saveEditedContent() {
      var valuesUpdates = {};
      var provenanceUpdates = {};
      var blockEdits = {};
      var nowIso = new Date().toISOString();

      // Sellar notas aclaratorias eliminando botones de borrado para registro inmutable (append-only)
      document.querySelectorAll('.btn-del-note').forEach(function(b) { b.remove(); });
      document.querySelectorAll('.as-intercalated-note .note-content').forEach(function(nc) { nc.contentEditable = 'false'; });

      document.querySelectorAll('[data-fk], .editable-clinical-data').forEach(function(el) {
        var fk = el.getAttribute('data-fk') || el.getAttribute('data-field-key') || el.id;
        if (fk) {
          var val = el.innerText || el.textContent || '';
          valuesUpdates[fk] = val.trim();
          provenanceUpdates[fk] = { src: 'final_edit', at: nowIso, reason: 'Edición post-llenado oficial' };
        }
      });

      document.querySelectorAll('.as-block-body[data-block]').forEach(function(el) {
        var bId = el.getAttribute('data-block');
        if (bId) {
          blockEdits[bId] = [{ fieldId: bId, action: 'replace', text: (el.innerText || '').trim(), at: nowIso, byUid: '', byName: 'Médico Editor' }];
        }
      });

      var sectionOrder = [];
      document.querySelectorAll('.as-sec[data-block]').forEach(function(s) {
        var bid = s.getAttribute('data-block');
        if (bid) sectionOrder.push(bid);
      });

      var overlayData = {
        blockEdits: blockEdits,
        intercalatedNotes: intercalatedNotesList,
        sectionOrder: sectionOrder,
        marginPreset: activeMargin,
        pageBreaks: pageBreaksList
      };

      try {
        if (window.opener && typeof window.opener.recibirEdicionImpresion === 'function') {
          window.opener.recibirEdicionImpresion({
            patientId: patientId,
            docType: docType,
            values: valuesUpdates,
            provenance: provenanceUpdates,
            overlay: overlayData,
            payload: valuesUpdates,
            editedAt: nowIso
          });
        }
      } catch (e) {}

      try {
        if ('BroadcastChannel' in window) {
          var channelName = 'ms:v2:' + instId + ':ache_swift_mediswift_bridge';
          var bc = new BroadcastChannel(channelName);
          bc.postMessage({
            type: 'MEDISWIFT_FINAL_EDIT_DOCUMENT',
            institutionId: instId,
            patientId: patientId,
            docType: docType,
            values: valuesUpdates,
            provenance: provenanceUpdates,
            overlay: overlayData,
            payload: valuesUpdates,
            clinicId: instId,
            timestamp: Date.now()
          });
        }
      } catch (e) {}

      var alertEl = document.getElementById('saveAlert');
      if (alertEl) {
        alertEl.style.display = 'block';
        setTimeout(function() { alertEl.style.display = 'none'; }, 4000);
      }
    }
  </script>
  ${options?.rehydrateFormControls ? `
  <script>
    (function rehydratePreviewDOM() {
      try {
        document.querySelectorAll('input:not([type="checkbox"]):not([type="radio"])').forEach(function(el) {
          if (el.hasAttribute('value')) el.value = el.getAttribute('value') || '';
        });
        document.querySelectorAll('textarea').forEach(function(el) {
          if (el.textContent) el.value = el.textContent;
        });
        document.querySelectorAll('input[type="checkbox"], input[type="radio"]').forEach(function(el) {
          el.checked = el.hasAttribute('checked');
        });
      } catch (e) {}
    })();
  </script>` : ''}
  ${options?.autoPrint ? `
  <script>
    (function() {
      var _printed = false;
      function _doPrintOnce() {
        if (_printed) return;
        _printed = true;
        try { window.print(); } catch(e) {}
      }
      window.addEventListener('load', function() { setTimeout(_doPrintOnce, 350); });
      setTimeout(_doPrintOnce, 800);
    })();
  </script>` : ''}
</body>
</html>`;
  return openHtmlInPrintWindow(html, {
    title: docWindowTitle,
    width: options?.width ?? 900,
    height: options?.height ?? 1100,
  });
}

export function printAcheMirror(
  patient: Patient,
  templateId: string,
  vals: Record<string, string>,
  profile?: PrintPhysicianProfile | { nombre?: string; cedulaProfesional?: string; especialidad?: string } | null,
): boolean {
  const nota = notaFromPatient(patient);
  const med = asPhysicianSignature(profile);
  const winOpts = {
    patientId: patient.id,
    patientNombre: patient.nombre,
    patient: patient,
    aseguradora: resolvePatientInsurerForFileName(patient, nota),
    fecha: patient.fechaAtencion || patient.fechaIngreso || patient.fecha,
    subType: vals.servicio || vals.especialidad || vals.servicioSolicitado,
    docType: templateId,
  };

  // 1. SOLICITUD DE LABORATORIO CLÍNICO (Opción A: 3 secciones condensadas con prioridad en título)
  if (templateId === 'sol_lab') {
    const prio = (vals.prioridad || 'Ordinaria / Rutina').toUpperCase();
    const estudios = vals.estudios || patient.solicitudes?.lab || '—';
    const diagnostico = vals.diagnostico || dx(patient) || '—';
    const indicaciones =
      [vals.indicacionesMuestra, vals.notas, patient.solicitudes?.labNotas]
        .map((s) => (s || '').trim())
        .filter(Boolean)
        .filter((v, i, a) => a.indexOf(v) === i)
        .join(' · ') || '—';
    openAsDocWin(
      'Solicitud de Laboratorio Clínico',
      `${asHeader('SOLICITUD DE LABORATORIO CLÍNICO')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec" data-block="sol_lab_estudios">1. ESTUDIOS DE LABORATORIO SOLICITADOS · PRIORIDAD: ${escapeHtml(prio)}</div>
       <div class="as-block-body editable-clinical-data" data-block="sol_lab_estudios" data-fk="lab_estudios" style="min-height:70px;font-size:11px;font-weight:700;color:#0f172a;">${escapeHtml(estudios)}</div>
       <div class="as-sec" data-block="sol_lab_dx">2. DIAGNÓSTICO PRESUNTIVO / JUSTIFICACIÓN CLÍNICA</div>
       <div class="as-block-body editable-clinical-data" data-block="sol_lab_dx" data-fk="lab_dx">${escapeHtml(diagnostico)}</div>
       <div class="as-sec" data-block="sol_lab_indicaciones">3. INDICACIONES DE TOMA DE MUESTRA Y PREPARACIÓN</div>
       <div class="as-block-body editable-clinical-data" data-block="sol_lab_indicaciones" data-fk="lab_indicaciones" style="min-height:30px;">${escapeHtml(indicaciones)}</div>
       ${med}
       ${asFooter()}`,
      winOpts,
    );
    return true;
  }

  // 2. SOLICITUD DE IMAGENOLOGÍA Y GABINETE (Opción A: 3 secciones condensadas)
  if (templateId === 'sol_imagen') {
    const prio = (vals.prioridad || 'Ordinaria / Rutina').toUpperCase();
    const estudios = vals.estudios || patient.solicitudes?.imaging || '—';
    const region = (vals.regionAnatomica || '').trim();
    const diag = (vals.diagnosticoPresuntivo || dx(patient) || '').trim();
    const regionDx =
      [
        region ? `Región anatómica / proyecciones: ${region}` : '',
        diag ? `Diagnóstico presuntivo: ${diag}` : '',
      ]
        .filter(Boolean)
        .join('\n') || '—';
    const indicaciones =
      [vals.indicacionesPreparacion, vals.notas, patient.solicitudes?.imagingNotas]
        .map((s) => (s || '').trim())
        .filter(Boolean)
        .filter((v, i, a) => a.indexOf(v) === i)
        .join(' · ') || '—';
    openAsDocWin(
      'Solicitud de Imagenología y Gabinete',
      `${asHeader('SOLICITUD DE IMAGENOLOGÍA Y GABINETE')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec" data-block="sol_img_estudios">1. ESTUDIOS DE GABINETE SOLICITADOS · PRIORIDAD: ${escapeHtml(prio)}</div>
       <div class="as-block-body editable-clinical-data" data-block="sol_img_estudios" data-fk="img_estudios" style="min-height:65px;font-size:11px;font-weight:700;color:#0f172a;">${escapeHtml(estudios)}</div>
       <div class="as-sec" data-block="sol_img_region_dx">2. REGIÓN ANATÓMICA Y DIAGNÓSTICO PRESUNTIVO</div>
       <div class="as-block-body editable-clinical-data" data-block="sol_img_region_dx" data-fk="img_region_dx">${escapeHtml(regionDx)}</div>
       <div class="as-sec" data-block="sol_img_indicaciones">3. INDICACIONES Y PREPARACIÓN DEL PACIENTE</div>
       <div class="as-block-body editable-clinical-data" data-block="sol_img_indicaciones" data-fk="img_indicaciones" style="min-height:30px;">${escapeHtml(indicaciones)}</div>
       ${med}
       ${asFooter()}`,
      winOpts,
    );
    return true;
  }

  // 3. HOJA DE INDICACIONES MÉDICAS
  if (templateId === 'sol_indicaciones') {
    const medList = vals.medicamentos || (typeof patient.receta === 'string' ? patient.receta : '') || '—';
    openAsDocWin(
      'Hoja de Indicaciones Médicas',
      `${asHeader('Hoja Oficial de Indicaciones Médicas')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec">1. Diagnóstico actual</div>
       <div class="as-block-body">${escapeHtml(vals.diagnostico || dx(patient) || '—')}</div>
       <div class="as-sec">2. Régimen nutricional y actividad</div>
       <div class="as-grid g2">
         ${asField('Dieta / vía oral', vals.dieta || '—')}
         ${asField('Actividad / reposo', vals.actividad || '—')}
       </div>
       <div class="as-sec">3. Soluciones parenterales e infusión</div>
       <div class="as-block-body">${escapeHtml(vals.solucionesIV || '—')}</div>
       <div class="as-sec">4. Medicamentos y prescripción hospitalaria</div>
       <div class="as-block-body" style="min-height:60px;font-size:11px;font-weight:700;">${escapeHtml(medList)}</div>
       <div class="as-sec">5. Cuidados generales de enfermería y monitorización</div>
       <div class="as-block-body">${escapeHtml(vals.cuidadosEnfermeria || '—')}</div>
       <div class="as-sec">6. Otras indicaciones y eventualidades</div>
       <div class="as-block-body" style="min-height:30px;">${escapeHtml(vals.otrasIndicaciones || '—')}</div>
       ${med}
       ${asFooter()}`,
      winOpts,
    );
    return true;
  }

  // 4. SOLICITUD DE INTERCONSULTA (Opción A: Solicitud médica simple en 3 secciones)
  if (templateId === 'sol_interconsulta') {
    const prio = (vals.prioridadConsulta || 'URGENTE').toUpperCase();
    const isUrg = prio.includes('URG');
    const pregunta = (vals.preguntaConsulta || vals.preguntaEspecifica || '').trim();
    openAsDocWin(
      'Solicitud de Interconsulta Médica',
      `${asHeader('INTERCONSULTA MÉDICA')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec" data-block="ic_datos">1. DATOS DE LA SOLICITUD Y SERVICIO CONSULTADO</div>
       <div class="as-grid g2" data-block="ic_datos">
         ${asField('Servicio al que solicita interconsulta', vals.servicioConsultado || patient.solicitudes?.especialidad || '—')}
         ${asField('Prioridad de la consulta', isUrg ? 'URGENTE' : 'PROGRAMADA')}
       </div>
       <div class="as-grid g2" data-block="ic_datos_2">
         ${asField('Diagnóstico presuntivo / CIE-10', vals.diagnosticoPresuntivo || vals.motivoInterconsulta || dx(patient) || '—')}
         ${asField('Fecha de solicitud', vals.fechaSolicitud || new Date().toISOString().slice(0, 10))}
       </div>
       <div class="as-sec" data-block="ic_motivo">2. MOTIVO POR EL QUE EL PACIENTE REQUIERE LA INTERCONSULTA</div>
       <div class="as-block-body editable-clinical-data" data-block="ic_motivo" data-fk="ic_resumen_clinico" style="min-height:90px;">${escapeHtml(vals.resumenClinico || vals.motivoInterconsulta || nota.padecimientoActual || '—')}</div>
       ${pregunta ? `<div class="as-sec" data-block="ic_pregunta">3. CONDUCTA O VALORACIÓN ESPECÍFICA SOLICITADA</div><div class="as-block-body">${escapeHtml(pregunta)}</div>` : ''}
       ${med}
       ${asFooter()}`,
      winOpts,
    );
    return true;
  }

  // 5. CONSENTIMIENTO INFORMADO (Opción B: 4 firmas segregadas NOM-004 §10.1.1)
  if (templateId === 'sol_consentimiento') {
    const procedimiento = vals.procedimiento || '—';
    const respNombre = vals.nombreResponsable || patient.nombre;
    openAsDocWin(
      'Consentimiento Informado',
      `${asHeader('Consentimiento Informado')}
       ${asPatientId(patient)}
       <div class="as-sec">1. Acto o procedimiento médico-quirúrgico autorizado</div>
       <div class="as-block-body" style="font-weight:700;font-size:11px;color:#0f172a;">${escapeHtml(procedimiento)}</div>
       <div class="as-sec">2. Descripción de objetivos y alcances del procedimiento</div>
       <div class="as-block-body">${escapeHtml(vals.descripcion || '—')}</div>
       <div class="as-sec">3. Riesgos inherentes, molestias y posibles complicaciones</div>
       <div class="as-block-body">${escapeHtml(vals.riesgos || '—')}</div>
       <div class="as-sec">4. Beneficios esperados y alternativas de tratamiento</div>
       <div class="as-grid g2">
         ${asField('Beneficios esperados', vals.beneficios || '—')}
         ${asField('Alternativas de manejo', vals.alternativas || '—')}
       </div>
       <div class="as-sec">5. Declaración de otorgamiento libre e informado</div>
       <div class="as-block-body" style="font-size:9.5px;line-height:1.45;background:#f8fafc;padding:8px 10px;">
         ${escapeHtml(vals.declaracion || 'Declaro que he recibido explicación clara, suficiente y comprensible sobre la naturaleza del procedimiento propuesto, sus objetivos, riesgos y beneficios. He formulado las preguntas necesarias y mis dudas han sido aclaradas a entera satisfacción. En pleno uso de mis facultades y en forma libre, otorgo mi pleno consentimiento. Autorizo expresamente la atención de contingencias o urgencias derivadas.')}
       </div>
       <div class="as-firma-container" style="margin-top:20px;display:grid;grid-template-columns:1fr 1fr;gap:20px;">
         <div class="as-firma-box" style="width:100%;">
           <div class="as-firma-name">${escapeHtml(respNombre)}</div>
           <div class="as-firma-meta">Paciente o Representante Legal</div>
           <div class="as-firma-meta" style="font-size:8px;color:#475569;">Firma de Conformidad</div>
         </div>
         <div class="as-firma-box" style="width:100%;">
           <div class="as-firma-name">${escapeHtml(profile?.nombre || '')}</div>
           ${profile?.cedulaProfesional ? `<div class="as-firma-meta">Cédula: ${escapeHtml(profile.cedulaProfesional)}</div>` : ''}
           <div class="as-firma-meta" style="font-size:8px;color:#475569;">Firma y Sello del Médico</div>
         </div>
       </div>
       <div class="as-firma-container" style="margin-top:16px;display:grid;grid-template-columns:1fr 1fr;gap:20px;">
         <div class="as-firma-box" style="width:100%;">
           <div class="as-firma-name">${escapeHtml(vals.testigo1 || 'Testigo 1')}</div>
           <div class="as-firma-meta">Testigo 1 (Nombre completo y firma — NOM-004)</div>
         </div>
         <div class="as-firma-box" style="width:100%;">
           <div class="as-firma-name">${escapeHtml(vals.testigo2 || 'Testigo 2')}</div>
           <div class="as-firma-meta">Testigo 2 (Nombre completo y firma — NOM-004)</div>
         </div>
       </div>
       ${asFooter()}`,
      winOpts,
    );
    return true;
  }

  // 6. HOJA DE ENFERMERÍA Y CUIDADOS HOSPITALARIOS
  if (templateId === 'sol_enfermeria') {
    openAsDocWin(
      'Hoja de Enfermería',
      `${asHeader('Hoja Oficial de Enfermería y Cuidados Hospitalarios')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec">1. Datos del turno y diagnóstico</div>
       <div class="as-grid g2">
         ${asField('Turno asignado', vals.turno || '—')}
         ${asField('Diagnóstico clínico', vals.diagnostico || dx(patient) || '—')}
       </div>
       <div class="as-sec">2. Cuidados generales y monitorización</div>
       <div class="as-block-body">${escapeHtml(vals.cuidadosGenerales || vals.indicacionesMedicas || '—')}</div>
       <div class="as-sec">3. Control y balance de líquidos (ingresos / egresos)</div>
       <div class="as-block-body">${escapeHtml(vals.controlLiquidos || '—')}</div>
       <div class="as-sec">4. Notas de observación y evolución de enfermería</div>
       <div class="as-block-body" style="min-height:50px;">${escapeHtml(vals.notasObservacion || '—')}</div>
       <div class="as-firma-container" style="margin-top:20px;display:grid;grid-template-columns:1fr 1fr;gap:20px;">
         <div class="as-firma-box" style="width:100%;">
           <div class="as-firma-name">${escapeHtml(vals.enfermeraNombre || 'Enfermera(o) Responsable de Turno')}</div>
           <div class="as-firma-meta">Personal de Enfermería</div>
         </div>
         <div class="as-firma-box" style="width:100%;">
           <div class="as-firma-name">${escapeHtml(profile?.nombre || '')}</div>
           ${profile?.cedulaProfesional ? `<div class="as-firma-meta">Cédula: ${escapeHtml(profile.cedulaProfesional)}</div>` : ''}
           <div class="as-firma-meta" style="font-size:8px;color:#94a3b8;">Firma de Revisión</div>
         </div>
       </div>
       ${asFooter()}`,
      winOpts,
    );
    return true;
  }

  // 7. NOTA DE EVOLUCIÓN MÉDICA (SOAP)
  if (templateId === 'nota_evolucion') {
    openAsDocWin(
      'Nota de Evolución Médica',
      `${asHeader('Nota Oficial de Evolución Médica')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       ${vals.evolucion_continua ? `
       <div class="as-sec">Evolución Clínica, Exploración, Diagnóstico y Plan Terapéutico</div>
       <div class="as-block-body" style="white-space:pre-wrap;line-height:1.6;">${escapeHtml(vals.evolucion_continua)}</div>
       ` : `
       <div class="as-sec">1. Subjetivo: evolución y cuadro clínico actual</div>
       <div class="as-block-body">${escapeHtml(vals.subjetivo || nota.padecimientoActual || 'No referido')}</div>
       <div class="as-sec">2. Objetivo: exploración física y estudios complementarios</div>
       <div class="as-block-body">${escapeHtml(vals.objetivo || nota.exploracionFisica || 'No referido')}</div>
       <div class="as-sec">3. Análisis: diagnóstico(s) y razonamiento médico</div>
       <div class="as-block-body">${escapeHtml(vals.analisis || vals.diagnostico || dx(patient) || '—')}</div>
       <div class="as-sec">4. Plan: tratamiento e indicaciones médicas</div>
       <div class="as-block-body">${escapeHtml(vals.plan || vals.tratamientoPlan || nota.tratamientoPlan || '—')}</div>
       <div class="as-sec">5. Pronóstico</div>
       <div class="as-block-body" style="min-height:24px;">${escapeHtml(vals.pronostico || nota.pronostico || '—')}</div>
       `}
       ${med}
       ${asFooter()}`,
      winOpts,
    );
    return true;
  }

  // 8. NOTA DE INGRESO / VALORACIÓN INICIAL
  if (templateId === 'nota_hc' || templateId === 'nota_ingreso') {
    const isHc = templateId === 'nota_hc';
    const motivo = isHc ? vals.motivoConsulta : vals.motivoIngreso;
    const pa = isHc ? vals.padecimientoActual : vals.resumenPadecimiento;
    const dxVal = isHc ? vals.diagnostico : vals.diagnosticoIngreso;
    const planVal = isHc ? vals.tratamientoPlan : vals.planManejo;
    openAsDocWin(
      isHc ? 'Historia Clínica' : 'Nota de Valoración Inicial / Ingreso',
      `${asHeader(isHc ? 'Historia Clínica General' : 'Nota Oficial de Valoración Inicial / Ingreso')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec">1. Motivo de consulta / ingreso</div>
       <div class="as-block-body">${escapeHtml(motivo || nota.motivoConsulta || '—')}</div>
       <div class="as-sec">2. Padecimiento actual</div>
       <div class="as-block-body">${escapeHtml(pa || nota.padecimientoActual || '—')}</div>
       ${
         isHc
           ? `<div class="as-sec">3. Antecedentes heredo-familiares</div><div class="as-block-body">${escapeHtml(vals.antecedentesHeredofamiliares || nota.antecedentesHeredofamiliares || 'No referido')}</div>
              <div class="as-sec">4. Antecedentes personales no patológicos</div><div class="as-block-body">${escapeHtml(vals.antecedentesPersonalesNoPatologicos || nota.antecedentesPersonalesNoPatologicos || 'No referido')}</div>
              <div class="as-sec">5. Antecedentes personales patológicos y alergias</div><div class="as-block-body">${escapeHtml(vals.antecedentesPersonalesPatologicos || nota.antecedentesPersonalesPatologicos || 'No referido')}</div>
              <div class="as-sec">6. Interrogatorio por aparatos y sistemas</div><div class="as-block-body">${escapeHtml(vals.interrogatorioAparatosSistemas || nota.interrogatorioAparatosSistemas || 'No referido')}</div>`
           : ''
       }
       <div class="as-sec">${isHc ? '7. Exploración física' : '3. Exploración física al ingreso'}</div>
       <div class="as-block-body">${escapeHtml(vals.exploracionFisica || nota.exploracionFisica || '—')}</div>
       <div class="as-sec">${isHc ? '8. Diagnóstico(s)' : '4. Diagnóstico de ingreso'}</div>
       <div class="as-block-body">${escapeHtml(dxVal || dx(patient) || '—')}</div>
       <div class="as-sec">${isHc ? '9. Plan terapéutico' : '5. Plan de manejo inicial'}</div>
       <div class="as-block-body">${escapeHtml(planVal || nota.tratamientoPlan || '—')}</div>
       <div class="as-sec">${isHc ? '10. Pronóstico' : '6. Pronóstico'}</div>
       <div class="as-block-body" style="min-height:24px;">${escapeHtml(vals.pronostico || nota.pronostico || '—')}</div>
       ${med}
       ${asFooter()}`,
      winOpts,
    );
    return true;
  }

  // 9. NOTA DE EGRESO Y ALTA HOSPITALARIA
  if (templateId === 'nota_egreso') {
    openAsDocWin(
      'Nota de Egreso Hospitalario',
      `${asHeader('Nota Oficial de Egreso y Alta Hospitalaria')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec">1. Datos del egreso</div>
       <div class="as-grid g2">
         ${asField('Motivo / condición al alta', vals.motivoEgreso || '—')}
         ${asField('Días de estancia hospitalaria', vals.diasEstancia || '—')}
       </div>
       <div class="as-sec">2. Diagnóstico(s) final(es) de egreso</div>
       <div class="as-block-body">${escapeHtml(vals.diagnosticoFinal || vals.diagnosticoEgreso || dx(patient) || '—')}</div>
       <div class="as-sec">3. Resumen clínico de la estancia hospitalaria</div>
       <div class="as-block-body">${escapeHtml(vals.resumenEstancia || vals.resumenEvolucion || '—')}</div>
       <div class="as-sec">4. Procedimientos realizados</div>
       <div class="as-block-body">${escapeHtml(vals.procedimientos || '—')}</div>
       <div class="as-sec">5. Medicamentos prescritos al alta</div>
       <div class="as-block-body" style="font-weight:700;">${escapeHtml(vals.medicamentosAlta || recetaText(patient, nota.tratamientoPlan) || '—')}</div>
       <div class="as-sec">6. Indicaciones generales y cuidados en casa</div>
       <div class="as-block-body">${escapeHtml(vals.recomendacionesGenerales || vals.indicacionesAlta || '—')}</div>
       <div class="as-sec">7. Datos de alarma y cita de seguimiento</div>
       <div class="as-block-body">${escapeHtml(vals.datosAlarma || vals.citas || '—')}</div>
       ${med}
       ${asFooter()}`,
      winOpts,
    );
    return true;
  }

  // 10. NOTA QUIRÚRGICA
  if (templateId === 'nota_quirurgica') {
    openAsDocWin(
      'Nota Quirúrgica',
      `${asHeader('Nota Oficial Quirúrgica y de Procedimientos')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec">1. Datos del procedimiento quirúrgico</div>
       <div class="as-grid g3">
         ${asField('Tipo de nota', vals.tipoNota || vals.tipo || '—')}
         ${asField('Clasificación ASA', vals.clasificacionAsa || '—')}
         ${asField('Tipo de anestesia', vals.tipoAnestesia || '—')}
       </div>
       <div class="as-sec">2. Procedimiento quirúrgico programado y realizado</div>
       <div class="as-block-body" style="font-weight:700;font-size:11px;">${escapeHtml(vals.procedimientoProgramado || vals.cirugiaProgramada || '—')}</div>
       <div class="as-sec">3. Diagnósticos pre y post-operatorios</div>
       <div class="as-grid g2">
         ${asField('Diagnóstico preoperatorio', vals.diagnosticoPreoperatorio || dx(patient) || '—')}
         ${asField('Diagnóstico postoperatorio', vals.diagnosticoPostoperatorio || vals.diagnosticoPreoperatorio || dx(patient) || '—')}
       </div>
       <div class="as-sec">4. Equipo quirúrgico participante</div>
       <div class="as-grid g2">
         ${asField('Cirujano(a) principal', vals.cirujano || profile?.nombre || '—')}
         ${asField('Ayudante(s) / Anestesiólogo', vals.ayudantes || vals.anestesiologo || '—')}
       </div>
       <div class="as-sec">5. Hallazgos transoperatorios y técnica</div>
       <div class="as-block-body">${escapeHtml(vals.hallazgosQuirurgicos || vals.hallazgosTransoperatorios || '—')}</div>
       <div class="as-sec">6. Balance transoperatorio</div>
       <div class="as-grid g3">
         ${asField('Sangrado aproximado', vals.sangradoAproximado || vals.sangrado || '—')}
         ${asField('Gasas y compresas', vals.gasasCompresas || '—')}
         ${asField('Incidentes / accidentes', vals.incidentes || '—')}
       </div>
       <div class="as-sec">7. Plan de manejo postquirúrgico</div>
       <div class="as-block-body">${escapeHtml(vals.planPostoperatorio || '—')}</div>
       ${med}
       ${asFooter()}`,
      winOpts,
    );
    return true;
  }

  // 11. RECETA MÉDICA OFICIAL (Opción B: Rp. + Alergias conocidas + Indicaciones + Datos de alarma)
  if (templateId === 'nota_receta') {
    const rxText = vals.prescripcion || recetaText(patient, nota.tratamientoPlan) || '—';
    const indicaciones = vals.indicacionesGenerales || vals.indicaciones || '—';
    const acheDataRec = (patient.acheSwift?.data as Record<string, unknown> | undefined) || {};
    const alergias = (vals.alergias || nota.alergias || String(acheDataRec.alergias_lista || '')).trim();
    const datosAlarma =
      vals.datosAlarma ||
      'Acudir a urgencias ante fiebre persistente, dificultad respiratoria, dolor intenso o reacción adversa al medicamento.';
    openAsDocWin(
      'Receta Médica Oficial',
      `${asHeader('Receta Médica Oficial')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       ${
         alergias
           ? `<div class="as-sec" data-block="alergias">Alergias conocidas</div>
              <div class="as-block-body editable-clinical-data" data-block="alergias" data-fk="alergias" style="color:#b91c1c;font-weight:700;background:#fff5f5;border-color:#fca5a5;">${escapeHtml(alergias)}</div>`
           : ''
       }
       <div class="as-sec" data-block="receta_prescripcion">Prescripción médica (Rp.)</div>
       <div class="as-block-body editable-clinical-data" data-block="receta_prescripcion" data-fk="prescripcion" style="min-height:90px;font-size:11.5px;font-weight:700;line-height:1.6;color:#0f172a;">${escapeHtml(rxText)}</div>
       <div class="as-sec" data-block="receta_indicaciones">Indicaciones generales y medidas higiénico-dietéticas</div>
       <div class="as-block-body editable-clinical-data" data-block="receta_indicaciones" data-fk="indicaciones">${escapeHtml(indicaciones)}</div>
       <div class="as-sec" data-block="receta_alarma">Datos de alarma y próxima cita</div>
       <div class="as-block-body editable-clinical-data" data-block="receta_alarma" data-fk="datosAlarma" style="min-height:30px;">${escapeHtml(datosAlarma)}</div>
       ${med}
       ${asFooter()}`,
      winOpts,
    );
    return true;
  }

  // 12. RESUMEN CLÍNICO OFICIAL (Opción A: 2 secciones condensadas de AcheSwift)
  if (templateId === 'nota_resumen') {
    const cuerpo = vals.cuerpoResumen || vals.resumenClinico || nota.padecimientoActual || '—';
    const diag = vals.diagnostico || dx(patient) || '—';
    openAsDocWin(
      'Resumen Médico',
      `${asHeader('RESUMEN MÉDICO DE ATENCIÓN')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec" data-block="resumen_clinico">RESUMEN DEL CUADRO CLÍNICO Y EVOLUCIÓN</div>
       <div class="as-block-body editable-clinical-data" data-block="resumen_clinico" data-fk="rm_texto" style="min-height:110px;text-align:justify;line-height:1.6;">${escapeHtml(cuerpo)}</div>
       <div class="as-sec" data-block="diagnostico">DIAGNÓSTICO(S) CLÍNICO(S)</div>
       <div class="as-block-body editable-clinical-data" data-block="diagnostico" data-fk="dx" style="font-weight:700;">${escapeHtml(diag)}</div>
       ${med}
       ${asFooter()}`,
      winOpts,
    );
    return true;
  }

  // 13. EVALUACIÓN CLÍNICA DE TRIAGE
  if (templateId === 'nota_triage') {
    openAsDocWin(
      'Evaluación de Triage',
      `${asHeader('Evaluación Clínica Inicial de Triage')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec">Clasificación de gravedad de triage</div>
       <div class="as-grid g3">
         ${asField('Nivel de urgencia', vals.nivelUrgencia || patient.prioridad || '—')}
         ${asField('Prioridad HIS', patient.prioridad || '—')}
         ${asField('Área de atención asignada', vals.destinoAsignado || patient.camaLabel || '—')}
       </div>
       <div class="as-sec">Motivo de consulta en recepción</div>
       <div class="as-block-body">${escapeHtml(vals.motivoConsultaTriage || vals.motivoConsulta || nota.motivoConsulta || '—')}</div>
       <div class="as-sec">Evaluación primaria (ABCDE)</div>
       <div class="as-block-body">${escapeHtml(vals.evaluacionPrimaria || '—')}</div>
       ${med}
       ${asFooter()}`,
      winOpts,
    );
    return true;
  }

  // 14. FORMATO GENÉRICO DE EXPEDIENTE CLÍNICO
  openAsDocWin(
    vals.title || 'Documento Oficial del Expediente',
    `${asHeader(vals.title || 'Documento Oficial del Expediente')}
     ${asPatientId(patient)}
     ${asVitals(patient)}
     <div class="as-sec">Contenido del registro</div>
     <div class="as-block-body" style="min-height:80px;">${escapeHtml(vals.body || vals.content || '—')}</div>
     ${med}
     ${asFooter()}`,
    winOpts,
  );
  return true;
}

const HC_NOTA_KEYS = [
  'motivoConsulta',
  'padecimientoActual',
  'antecedentesHeredofamiliares',
  'antecedentesPersonalesNoPatologicos',
  'antecedentesPersonalesPatologicos',
  'interrogatorioAparatosSistemas',
  'exploracionFisica',
  'estudiosAuxiliares',
  'diagnostico',
  'tratamientoPlan',
] as const;

const HC_ACHE_ALIASES: Record<string, string[]> = {
  motivoConsulta: ['motivo'],
  padecimientoActual: ['padecimiento'],
  antecedentesHeredofamiliares: ['ahf_otros'],
  antecedentesPersonalesNoPatologicos: ['apnp_otros'],
  antecedentesPersonalesPatologicos: ['app_otros'],
  interrogatorioAparatosSistemas: ['dig_det'],
  estudiosAuxiliares: ['estudios'],
  diagnostico: ['dx'],
  tratamientoPlan: ['plan'],
};

const EVOL_MAP: Record<string, { nota: keyof NotaMedicaNom004; ache: string }> = {
  subjetivo: { nota: 'padecimientoActual', ache: 'ne_evolucion' },
  objetivo: { nota: 'estudiosAuxiliares', ache: 'ne_labs' },
  analisis: { nota: 'diagnostico', ache: 'ne_dx' },
  plan: { nota: 'tratamientoPlan', ache: 'ne_tratamiento' },
  pronostico: { nota: 'pronostico', ache: 'ne_pronostico' },
};

export function stripTemplateDefaults(
  templateId: string,
  vals: Record<string, string>,
): Record<string, string> {
  const dflt = ALL_CLINICAL_TEMPLATES.find((t) => t.id === templateId)?.defaultFields || {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(vals)) {
    const d = (dflt[k] ?? '').trim();
    out[k] = typeof v === 'string' && d && v.trim() === d ? '' : v;
  }
  return out;
}

export function applyEditorValuesToAcheSwift(
  patient: Patient,
  nota: NotaMedicaNom004,
  templateId: string,
  valsIn: Record<string, string>,
): { patient: Patient; nota: NotaMedicaNom004 } {
  const vals = stripTemplateDefaults(templateId, valsIn);
  const outNota: NotaMedicaNom004 = { ...nota };
  const ache: Record<string, unknown> = {
    ...((patient.acheSwift?.data as Record<string, unknown> | undefined) || {}),
  };
  const setNota = (k: keyof NotaMedicaNom004, v: string) => {
    (outNota as unknown as Record<string, unknown>)[k as string] = v;
  };

  if (templateId === 'nota_evolucion') {
    for (const [field, m] of Object.entries(EVOL_MAP)) {
      if (typeof vals[field] !== 'string' || !vals[field].trim()) continue;
      setNota(m.nota, vals[field]);
      ache[m.ache] = vals[field];
    }
    if (typeof vals.pronostico === 'string' && vals.pronostico.trim()) ache.pronostico = vals.pronostico;
  } else {
    for (const k of HC_NOTA_KEYS) {
      if (typeof vals[k] !== 'string' || !vals[k].trim()) continue;
      setNota(k, vals[k]);
      for (const alias of HC_ACHE_ALIASES[k] || []) ache[alias] = vals[k];
    }
    if (typeof vals.exploracionFisica === 'string' && vals.exploracionFisica.trim()) {
      ache.ef_bloque_unico = vals.exploracionFisica;
      ache.rn_ef = vals.exploracionFisica;
    }
  }

  const outPatient: Patient = {
    ...patient,
    acheSwift: {
      rev: patient.acheSwift?.rev ?? 0,
      savedAt: patient.acheSwift?.savedAt ?? '',
      source: patient.acheSwift?.source ?? 'medi-swift',
      data: ache,
    },
  };
  return { patient: outPatient, nota: outNota };
}

/** Formatos del editor de plantillas oficiales. */
export function printOfficialByTemplateId(
  patient: Patient,
  templateId: string,
  vals: Record<string, string>,
  opts?: { profile?: UserProfile | PrintPhysicianProfile | null; nota?: ReturnType<typeof parseNotaFromPatient> },
): boolean {
  const resolvedDoc = resolveClinicalDoctor({
    patient,
    nota: opts?.nota,
    profile: (opts?.profile as UserProfile) || null,
    vals,
  });
  const physician: PrintPhysician = {
    nombre: resolvedDoc.nombre,
    cedulaProfesional: resolvedDoc.cedula !== '—' ? resolvedDoc.cedula : undefined,
    especialidad: resolvedDoc.especialidad,
  };
  const nota = opts?.nota || notaFromPatient(patient);

  switch (templateId) {
    case 'nota_hc':
    case 'nota_hc_ped':
    case 'nota_hc_rn': {
      const filled = applyEditorValuesToAcheSwift(patient, nota, templateId, vals);
      if (templateId === 'nota_hc') printAcheSwiftHistoriaClinica(filled.patient, filled.nota, opts?.profile as UserProfile);
      else if (templateId === 'nota_hc_ped') printAcheSwiftHcPed(filled.patient, filled.nota, opts?.profile as UserProfile);
      else if (templateId === 'nota_hc_rn') printAcheSwiftHcRn(filled.patient, filled.nota, opts?.profile as UserProfile);
      return true;
    }
    case 'sol_interconsulta': {
      printAcheSwiftNotaInterconsulta(patient, vals, opts?.profile as UserProfile);
      return true;
    }
    default: {
      return printAcheMirror(patient, templateId, vals, physician);
    }
  }
}

/**
 * Abre el formato oficial de impresión según el tipo de evento del expediente.
 * Todo evento se enruta hacia el formato unificado membretado de AcheSwift.
 */
export function printOfficialByEventType(
  patient: Patient,
  type: ClinicalEventType,
  opts?: {
    profile?: UserProfile | PrintPhysicianProfile | null;
    event?: ClinicalEvent;
    body?: string;
  },
): void {
  const nota = notaFromPatient(patient);
  const rawBody = (opts?.body || opts?.event?.body || '').trim();
  const parsedVals = tryParseJsonVals(rawBody);
  const inferredTpl = inferTemplateIdFromEvent(type, opts?.event?.title, parsedVals);

  const resolvedDoc = resolveClinicalDoctor({
    patient,
    nota,
    profile: (opts?.profile as UserProfile) || null,
    vals: parsedVals || undefined,
  });
  const physician: PrintPhysician = {
    nombre: resolvedDoc.nombre,
    cedulaProfesional: resolvedDoc.cedula !== '—' ? resolvedDoc.cedula : undefined,
    especialidad: resolvedDoc.especialidad,
  };

  if (parsedVals && inferredTpl) {
    const handled = printOfficialByTemplateId(patient, inferredTpl, parsedVals, {
      profile: opts?.profile,
      nota,
    });
    if (handled) return;
  }

  const body = parsedVals
    ? Object.entries(parsedVals)
        .filter(([k, v]) => !k.startsWith('__') && Boolean((v || '').trim()))
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n')
    : rawBody;

  switch (type) {
    case 'historia_clinica':
      if (nota.tipoModalidad === 'pediatrico') {
        printAcheSwiftHcPed(patient, nota, opts?.profile as UserProfile);
      } else if (nota.tipoModalidad === 'rn') {
        printAcheSwiftHcRn(patient, nota, opts?.profile as UserProfile);
      } else {
        printAcheSwiftHistoriaClinica(patient, nota, opts?.profile as UserProfile);
      }
      return;
    case 'solicitud_laboratorio':
      printAcheMirror(
        patient,
        'sol_lab',
        {
          estudios: parsedVals?.estudios || body || patient.solicitudes?.lab || '',
          diagnostico: parsedVals?.diagnostico || dx(patient),
          notas: patient.solicitudes?.labNotas || '',
          prioridad: parsedVals?.prioridad || 'Rutina / Ordinaria',
          indicacionesMuestra: parsedVals?.indicacionesMuestra || '',
        },
        physician,
      );
      return;
    case 'solicitud_radiologia':
      printAcheMirror(
        patient,
        'sol_imagen',
        {
          estudios: parsedVals?.estudios || body || patient.solicitudes?.imaging || '',
          diagnosticoPresuntivo: parsedVals?.diagnosticoPresuntivo || dx(patient),
          notas: patient.solicitudes?.imagingNotas || '',
          regionAnatomica: parsedVals?.regionAnatomica || '',
          indicacionesPreparacion: parsedVals?.indicacionesPreparacion || '',
          prioridad: parsedVals?.prioridad || 'Rutina / Ordinaria',
        },
        physician,
      );
      return;
    case 'nota_evolucion':
      printAcheSwiftNotaEvolucion(patient, nota, opts?.profile as UserProfile, parsedVals?.subjetivo || body);
      return;
    case 'nota_ingreso_urgencias':
    case 'nota_ingreso_hospitalizacion':
      printAcheMirror(
        patient,
        'nota_ingreso',
        {
          motivoIngreso: parsedVals?.motivoIngreso || nota.motivoConsulta || 'Atención de urgencia / ingreso',
          resumenPadecimiento: parsedVals?.resumenPadecimiento || nota.padecimientoActual || body,
          exploracionFisica: parsedVals?.exploracionFisica || nota.exploracionFisica || '',
          diagnosticoIngreso: parsedVals?.diagnosticoIngreso || dx(patient),
          planManejo: parsedVals?.planManejo || nota.tratamientoPlan || '',
          pronostico: parsedVals?.pronostico || nota.pronostico || '',
        },
        physician,
      );
      return;
    case 'nota_alta':
      printAcheMirror(
        patient,
        'nota_egreso',
        {
          diagnosticoFinal: parsedVals?.diagnosticoFinal || dx(patient),
          motivoEgreso: parsedVals?.motivoEgreso || body || 'Mejoría clínica',
          resumenEstancia: parsedVals?.resumenEstancia || nota.padecimientoActual || '',
          medicamentosAlta: parsedVals?.medicamentosAlta || recetaText(patient, nota.tratamientoPlan),
          recomendacionesGenerales: parsedVals?.recomendacionesGenerales || nota.tratamientoPlan || '',
          datosAlarma: parsedVals?.datosAlarma || '',
        },
        physician,
      );
      return;
    case 'consentimiento':
      printAcheMirror(
        patient,
        'sol_consentimiento',
        {
          procedimiento: parsedVals?.procedimiento || body || 'Atención médica integral, procedimientos diagnósticos y terapéuticos',
          descripcion: parsedVals?.descripcion || '',
          riesgos: parsedVals?.riesgos || '',
          beneficios: parsedVals?.beneficios || '',
          alternativas: parsedVals?.alternativas || '',
          nombreResponsable: patient.nombre,
        },
        physician,
      );
      return;
    case 'signos':
      printAcheMirror(
        patient,
        'nota_triage',
        {
          nivelUrgencia: parsedVals?.nivelUrgencia || patient.prioridad || 'Urgencia Calificada',
          destinoAsignado: parsedVals?.destinoAsignado || patient.camaLabel || 'Observación',
          motivoConsultaTriage: parsedVals?.motivoConsultaTriage || nota.motivoConsulta || body || '',
          evaluacionPrimaria: parsedVals?.evaluacionPrimaria || '',
        },
        physician,
      );
      return;
    case 'receta':
      printAcheMirror(
        patient,
        'nota_receta',
        {
          prescripcion: parsedVals?.prescripcion || recetaText(patient, nota.tratamientoPlan) || body,
          indicacionesGenerales: parsedVals?.indicacionesGenerales || '',
        },
        physician,
      );
      return;
    default: {
      const title = opts?.event?.title || CLINICAL_EVENT_LABELS[type] || 'Documento Clínico';
      printAcheMirror(
        patient,
        'generic',
        {
          title,
          body: body || 'Documento registrado en el expediente clínico digital.',
        },
        physician,
      );
    }
  }
}
