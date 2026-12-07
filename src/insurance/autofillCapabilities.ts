/**
 * Lógica pura de capacidades, emparejamiento de plantillas dinámicas y autollenado universal de PDF
 * (cero React / Firebase para permitir pruebas unitarias directas en Node).
 */
import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { NotaMedicaNom004 } from '../types/nom004';
import type { FormatTemplate, InsurerConfig } from '../types/settings';
import type { InsuranceTemplate, InsuranceTemplateField } from '../types/insuranceTemplate';
import type { FormatField } from '../engine/insurance/schema';
import { isKnownKey } from '../engine/insurance/canonical';
import { hcCanonicalKey } from '../engine/insurance/canonical-hc';
import { describeAcroFormFields } from '../engine/insurance/fill/acroform';
import { normalizeText, suggestAllLocal } from '../engine/insurance/suggest';
import { findHcCatalogField } from '../constants/hcFieldCatalog';
import { isOnlyHistoriaClinicaInsurer } from '../constants/aseguradoras';
import { fillFieldsForPatient } from './fillInsurerPdf';
import { fillMappedPdf } from '../utils/fillMappedPdf';
import type { HcSourceKey, PdfFieldBinding } from '../utils/informeHcMap';

export type BuiltinInsurerKey = 'qualitas' | 'chubb' | 'pemex';

export type AutofillSourceKind =
  | 'engine'
  | 'mapped_pdf'
  | 'acroform_pdf'
  | 'dynamic_pdf'
  | 'dynamic_sheet'
  | 'builtin'
  | 'none';

export interface InsurerAutofillCapability {
  capable: boolean;
  sourceKind: AutofillSourceKind;
  builtinKey: BuiltinInsurerKey | null;
  hasPublishedEngineFormat: boolean;
  hasPdfFormat: boolean;
  hasMappedFormat: boolean;
  sheetOnlyNoConfig: boolean;
  pdfFormats: FormatTemplate[];
  mappedFormats: FormatTemplate[];
  matchingTemplates: InsuranceTemplate[];
  fillableTemplates: InsuranceTemplate[];
}

export function normalizeInsurerKey(s?: string | null): string {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function slugInsurerKey(s?: string | null): string {
  return normalizeInsurerKey(s)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function detectBuiltinInsurerKey(nameOrId?: string | null): BuiltinInsurerKey | null {
  const k = normalizeInsurerKey(nameOrId);
  if (!k) return null;
  if (k.includes('qualitas')) return 'qualitas';
  if (k.includes('chubb')) return 'chubb';
  if (k.includes('pemex') || k.includes('amhi')) return 'pemex';
  return null;
}

const GENERIC_NON_MATCH_KEYS = new Set(['otra', 'particular', 'desconocido', 'imss', 'issste', 'seguro-popular']);

export function findMatchingTemplatesForInsurer(
  insurer: InsurerConfig | undefined,
  insurerName: string | undefined,
  templates: InsuranceTemplate[],
): InsuranceTemplate[] {
  if (!templates.length) return [];

  const rawCandidates = [insurer?.id, insurer?.nombre, insurerName].filter(
    (v): v is string => typeof v === 'string' && Boolean(v.trim()),
  );
  const builtin = detectBuiltinInsurerKey(insurer?.nombre ?? insurer?.id ?? insurerName);
  if (builtin) rawCandidates.push(builtin);

  const exactSlugs = new Set<string>();
  const normNames: string[] = [];

  for (const raw of rawCandidates) {
    const slug = slugInsurerKey(raw);
    const norm = normalizeInsurerKey(raw);
    if (!slug) continue;
    // Allow matching 'particular' only when it came explicitly from a selected insurer id
    if (GENERIC_NON_MATCH_KEYS.has(slug) && raw !== insurer?.id) continue;
    exactSlugs.add(slug);
    if (norm) normNames.push(norm);
  }

  if (exactSlugs.size === 0 && normNames.length === 0) return [];

  const matched = templates.filter((tpl) => {
    const tSlug = slugInsurerKey(tpl.insurerKey);
    const tNormKey = normalizeInsurerKey(tpl.insurerKey).replace(/-/g, ' ');
    const tNormName = normalizeInsurerKey(tpl.name);
    if (tSlug === 'otra' && !exactSlugs.has('otra')) return false;
    if (tSlug && exactSlugs.has(tSlug)) return true;
    for (const target of normNames) {
      if (tNormKey && tNormKey.length >= 3 && (target.includes(tNormKey) || tNormKey.includes(target))) {
        return true;
      }
      if (tNormName && target.length >= 3 && tNormName.includes(target)) {
        return true;
      }
    }
    return false;
  });

  // Prefer PDF templates over sheet templates when both match
  return [...matched].sort((a, b) => {
    const score = (t: InsuranceTemplate) => (t.kind === 'pdf' && (t.pdfUrl || t.pdfStoragePath) ? 2 : 1);
    return score(b) - score(a);
  });
}

export function hasTemplateFillableFields(tpl: InsuranceTemplate): boolean {
  if (tpl.kind === 'pdf' && Boolean(tpl.pdfUrl || tpl.pdfStoragePath)) return true;
  return tpl.fields.some((f) => Boolean(f.mappedHcField || f.defaultValue));
}

export function hasInsurerAutofillCapability(args: {
  insurer?: InsurerConfig;
  insurerName?: string | null;
  templates?: InsuranceTemplate[];
  hasPublishedEngineFormat?: boolean;
}): InsurerAutofillCapability {
  const templates = args.templates || [];
  const insurerName = args.insurer?.nombre ?? args.insurerName ?? '';
  const builtinKey = detectBuiltinInsurerKey(args.insurer?.id ?? insurerName);
  const pdfFormats = (args.insurer?.formatos || []).filter((f) => Boolean(f.pdfUrl || f.pdfStoragePath));
  const mappedFormats = pdfFormats.filter((f) => (f.fieldMap || []).some((b) => Boolean(b.hcKey)));
  const matchingTemplates = findMatchingTemplatesForInsurer(args.insurer, insurerName, templates);
  const fillableTemplates = matchingTemplates.filter(hasTemplateFillableFields);
  const hasEngine = Boolean(args.hasPublishedEngineFormat);

  const hasCustomConfig = hasEngine || pdfFormats.length > 0 || fillableTemplates.length > 0;
  const sheetOnlyNoConfig = isOnlyHistoriaClinicaInsurer(insurerName) && !hasCustomConfig && !builtinKey;

  let sourceKind: AutofillSourceKind = 'none';
  if (hasEngine) sourceKind = 'engine';
  else if (mappedFormats.length > 0) sourceKind = 'mapped_pdf';
  else if (fillableTemplates.some((t) => t.kind === 'pdf' && (t.pdfUrl || t.pdfStoragePath))) sourceKind = 'dynamic_pdf';
  else if (pdfFormats.length > 0) sourceKind = 'acroform_pdf';
  else if (fillableTemplates.length > 0) sourceKind = 'dynamic_sheet';
  else if (builtinKey) sourceKind = 'builtin';

  const capable = !sheetOnlyNoConfig && sourceKind !== 'none';

  return {
    capable,
    sourceKind,
    builtinKey,
    hasPublishedEngineFormat: hasEngine,
    hasPdfFormat: pdfFormats.length > 0,
    hasMappedFormat: mappedFormats.length > 0,
    sheetOnlyNoConfig,
    pdfFormats,
    mappedFormats,
    matchingTemplates,
    fillableTemplates,
  };
}

function stripRandomIdSuffix(id: string): string {
  return id.replace(/_[a-z0-9]{4,6}$/i, '');
}

function resolveCanonicalSourceKey(rawKey: string): string {
  if (findHcCatalogField(rawKey)) return hcCanonicalKey(rawKey);
  if (isKnownKey(rawKey)) return rawKey;
  return hcCanonicalKey(rawKey);
}

/**
 * Empareja campos definidos en una InsuranceTemplate con los recuadros AcroForm reales de un PDF.
 */
export function buildFormatFieldsFromTemplate(
  templateFields: InsuranceTemplateField[],
  acroFields: Array<{ name: string; kind: 'text' | 'checkbox' | 'other'; maxLen?: number; multiline?: boolean }>,
): { fields: FormatField[]; matchedAcroNames: Set<string>; explicitlyDeclaredAcroNames: Set<string> } {
  const usable = acroFields.filter((d) => d.kind !== 'other');
  const byExact = new Map(usable.map((d) => [d.name, d]));
  const byLower = new Map(usable.map((d) => [d.name.toLowerCase().trim(), d]));
  const byNorm = new Map(usable.map((d) => [normalizeText(d.name), d]));

  const out: FormatField[] = [];
  const matchedAcroNames = new Set<string>();
  const explicitlyDeclaredAcroNames = new Set<string>();

  for (const tf of templateFields) {
    const idNorm = normalizeText(stripRandomIdSuffix(tf.id));
    const labelNorm = normalizeText(tf.label);
    const acro =
      byExact.get(tf.id) ??
      byExact.get(tf.label) ??
      byLower.get(tf.id.toLowerCase().trim()) ??
      byLower.get(tf.label.toLowerCase().trim()) ??
      (idNorm ? byNorm.get(idNorm) : undefined) ??
      (labelNorm ? byNorm.get(labelNorm) : undefined);

    if (!acro) continue;
    explicitlyDeclaredAcroNames.add(acro.name);

    const hasSource = Boolean(tf.mappedHcField || tf.defaultValue);
    if (!hasSource || matchedAcroNames.has(acro.name)) continue;

    matchedAcroNames.add(acro.name);
    const catalog = tf.mappedHcField ? findHcCatalogField(tf.mappedHcField) : undefined;
    const isMark = acro.kind === 'checkbox' || catalog?.kind === 'boolean';
    const fieldKind: FormatField['kind'] = isMark ? 'mark' : tf.multiline || acro.multiline ? 'multiline' : 'text';

    if (tf.mappedHcField) {
      const canonicalKey = resolveCanonicalSourceKey(tf.mappedHcField);
      out.push({
        id: tf.id || acro.name,
        pdfField: acro.name,
        label: tf.label,
        kind: fieldKind,
        source: { type: 'canonical', key: canonicalKey },
        transforms: tf.defaultValue ? [{ op: 'defaultIfEmpty', arg: tf.defaultValue }] : undefined,
        maxLen: acro.maxLen,
        origin: 'manual',
      });
    } else if (tf.defaultValue) {
      out.push({
        id: tf.id || acro.name,
        pdfField: acro.name,
        label: tf.label,
        kind: acro.kind === 'checkbox' ? 'mark' : 'text',
        source: { type: 'const', value: tf.defaultValue },
        maxLen: acro.maxLen,
        origin: 'manual',
      });
    }
  }

  return { fields: out, matchedAcroNames, explicitlyDeclaredAcroNames };
}

/**
 * Sugiere automáticamente claves canónicas para recuadros AcroForm no mapeados explícitamente.
 */
export function buildSuggestedAcroFormFields(
  acroFields: Array<{ name: string; kind: 'text' | 'checkbox' | 'other'; maxLen?: number; multiline?: boolean }>,
  excludeNames?: Set<string>,
  minConfidence = 0.55,
): FormatField[] {
  const pending = acroFields.filter((d) => d.kind !== 'other' && !excludeNames?.has(d.name));
  if (!pending.length) return [];

  const suggestions = suggestAllLocal(
    pending.map((d) => ({
      id: d.name,
      pdfField: d.name,
      label: d.name,
      kind: d.kind,
      maxLen: d.maxLen,
    })),
  );

  const byName = new Map(pending.map((d) => [d.name, d]));
  const fields: FormatField[] = [];
  for (const s of suggestions) {
    if (!s.key || s.confidence < minConfidence) continue;
    const acro = byName.get(s.fieldId);
    if (!acro) continue;
    fields.push({
      id: acro.name,
      pdfField: acro.name,
      label: acro.name,
      kind: acro.kind === 'checkbox' ? 'mark' : acro.multiline ? 'multiline' : 'text',
      source: { type: 'canonical', key: s.key },
      maxLen: acro.maxLen,
      confidence: s.confidence,
      origin: 'rule',
    });
  }
  return fields;
}

/**
 * Llena los bytes de cualquier plantilla PDF usando el mapeo explícito del usuario + sugerencias locales en huecos AcroForm.
 */
export async function fillDynamicPdfTemplateBytes(
  pdfBytes: ArrayBuffer | Uint8Array,
  template: Pick<InsuranceTemplate, 'name' | 'fields'>,
  patient: Patient,
  profile?: UserProfile | null,
  nota?: NotaMedicaNom004 | null,
) {
  const acro = await describeAcroFormFields(pdfBytes);
  const usable = acro.filter((d) => d.kind !== 'other');
  if (!usable.length) {
    const bindings: PdfFieldBinding[] = template.fields
      .filter((f) => f.mappedHcField)
      .map((f) => ({
        pdfField: f.id,
        hcKey: f.mappedHcField as HcSourceKey,
      }));
    if (bindings.length > 0) {
      const bytes = await fillMappedPdf(pdfBytes, patient, profile, bindings);
      return { bytes, filledCount: bindings.length };
    }
    const defaultBindings: PdfFieldBinding[] = [
      { pdfField: 'nombre', hcKey: 'nombre', x: 72, y: 700 },
      { pdfField: 'edad', hcKey: 'edad', x: 450, y: 700 },
      { pdfField: 'diagnostico', hcKey: 'diagnostico', x: 72, y: 550 },
    ];
    const bytes = await fillMappedPdf(pdfBytes, patient, profile, defaultBindings);
    return { bytes, filledCount: defaultBindings.length };
  }

  const { fields: explicitFields, matchedAcroNames, explicitlyDeclaredAcroNames } =
    buildFormatFieldsFromTemplate(template.fields, usable);

  const autoSuggested = buildSuggestedAcroFormFields(
    usable,
    new Set([...matchedAcroNames, ...explicitlyDeclaredAcroNames]),
    0.55,
  );

  // Campos dinámicos capturados en HC (aseg_dyn_<slug>) para recuadros AcroForm personalizados sin mapeo previo
  const coveredNames = new Set([
    ...explicitFields.map((f) => f.pdfField),
    ...autoSuggested.map((f) => f.pdfField),
  ]);
  const acheBag: Record<string, unknown> = {
    ...((patient.acheSwift?.data as Record<string, unknown>) || {}),
    ...((nota?.acheSwiftData as Record<string, unknown>) || {}),
  };
  const dynamicCustomFields: FormatField[] = [];
  for (const acro of usable) {
    if (coveredNames.has(acro.name)) continue;
    const slug = normalizeInsurerKey(acro.name).replace(/[^a-z0-9]/g, '');
    if (!slug) continue;
    const dynKey = `aseg_dyn_${slug}`;
    const rawVal = acheBag[dynKey];
    if (rawVal != null && String(rawVal).trim() !== '') {
      dynamicCustomFields.push({
        id: acro.name,
        pdfField: acro.name,
        label: acro.name,
        kind: acro.kind === 'checkbox' ? 'mark' : acro.multiline ? 'multiline' : 'text',
        source: { type: 'canonical', key: dynKey },
        maxLen: acro.maxLen,
        origin: 'manual',
      });
    }
  }

  const combined = [...explicitFields, ...autoSuggested, ...dynamicCustomFields];
  if (!combined.length) {
    throw new Error(
      `La plantilla "${template.name}" tiene ${usable.length} recuadro(s) en el PDF, pero ninguno está asignado a la historia clínica todavía. Asigne al menos un campo en el editor de plantillas.`,
    );
  }

  return fillFieldsForPatient(pdfBytes, combined, patient, profile, nota);
}

/**
 * Estampa firma táctil PNG en la última página del PDF si existe data URL válida.
 */
export async function stampSignatureOnPdfBytes(
  bytes: Uint8Array,
  signatureDataUrl?: string | null,
): Promise<Uint8Array> {
  if (!signatureDataUrl || !signatureDataUrl.startsWith('data:image/')) return bytes;
  try {
    const { PDFDocument } = await import('pdf-lib');
    const sigDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const pngImage = await sigDoc.embedPng(signatureDataUrl);
    const pages = sigDoc.getPages();
    const lastPage = pages[pages.length - 1];
    if (lastPage) {
      const { width } = lastPage.getSize();
      lastPage.drawImage(pngImage, {
        x: width - 190,
        y: 42,
        width: 130,
        height: 45,
      });
      return new Uint8Array(await sigDoc.save());
    }
  } catch (err) {
    console.warn('No se pudo estampar la firma táctil en el PDF:', err);
  }
  return bytes;
}
