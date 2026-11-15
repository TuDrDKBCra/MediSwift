/**
 * Orquestador universal de autollenado de informes médicos de aseguradoras y convenios.
 * Soporta cualquier aseguradora con: versión publicada del motor, PDF con fieldMap legado,
 * PDF AcroForm con mapeo automático/sugerido, plantilla dinámica (PDF o hoja) y plantillas oficiales
 * integradas (Quálitas, CHUBB, PEMEX/AMHI), sin restringir el llenado a dos compañías.
 */
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { NotaMedicaNom004 } from '../types/nom004';
import type { FormatTemplate, InsurerConfig } from '../types/settings';
import { INSURANCE_TEMPLATES_COLLECTION, type InsuranceTemplate } from '../types/insuranceTemplate';
import { findCatalogInsurer } from '../engine/insurance/catalog';
import { describeAcroFormFields } from '../engine/insurance/fill/acroform';
import type { FormatField } from '../engine/insurance/schema';
import type { PdfFieldBinding } from '../utils/informeHcMap';
import { QUALITAS_TEMPLATE_URL } from '../utils/qualitasFill';
import { findInsurerForPatient } from '../utils/insurerMatch';
import { openFilePreview } from '../utils/filePreview';
import { printMappedInsuranceSheet } from '../utils/printInsuranceSheet';
import { logClinicalEvent } from '../services/clinicalAuditService';
import { fillMappedPdf } from '../utils/fillMappedPdf';
import { fillBuiltinInsurerPdf, fillFieldsForPatient, fillLegacyBindings } from './fillInsurerPdf';
import { downloadStoragePdf, loadPublishedInformeFormat } from './insurersRepository';
import {
  buildFormatFieldsFromTemplate,
  buildSuggestedAcroFormFields,
  detectBuiltinInsurerKey,
  fillDynamicPdfTemplateBytes,
  findMatchingTemplatesForInsurer,
  hasInsurerAutofillCapability,
  slugInsurerKey,
  stampSignatureOnPdfBytes,
  type AutofillSourceKind,
  type BuiltinInsurerKey,
} from './autofillCapabilities';

export * from './autofillCapabilities';

export interface PublishedInsurerFormatMatch {
  formatId: string;
  version: number;
  fields: FormatField[];
  storagePath?: string;
  matchedInsurerId: string;
}

export async function loadPublishedFormatForInsurer(
  insurerIdOrName?: string | null,
  insurerDisplayName?: string | null,
): Promise<PublishedInsurerFormatMatch | null> {
  const catalogMatch =
    findCatalogInsurer(insurerIdOrName || '') ?? findCatalogInsurer(insurerDisplayName || '');
  const builtin = detectBuiltinInsurerKey(insurerDisplayName || insurerIdOrName);
  const rawIds = [
    insurerIdOrName?.trim(),
    slugInsurerKey(insurerIdOrName),
    catalogMatch?.id,
    slugInsurerKey(insurerDisplayName),
    builtin,
  ];
  const seen = new Set<string>();
  for (const id of rawIds) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const found = await loadPublishedInformeFormat(id);
    if (found) return { ...found, matchedInsurerId: id };
  }
  return null;
}

export async function fetchInsurerPdfBytes(source: {
  storagePath?: string | null;
  url?: string | null;
}): Promise<Uint8Array> {
  let storageErr: unknown = null;
  if (source.storagePath) {
    try {
      return await downloadStoragePdf(source.storagePath);
    } catch (e) {
      storageErr = e;
      if (!source.url) throw e;
    }
  }
  if (source.url) {
    const res = await fetch(source.url);
    if (!res.ok) {
      throw new Error(`No se pudo cargar la plantilla PDF (${res.status}).`);
    }
    return new Uint8Array(await res.arrayBuffer());
  }
  if (storageErr) throw storageErr instanceof Error ? storageErr : new Error('No se pudo descargar el PDF.');
  throw new Error('La plantilla seleccionada no tiene archivo PDF disponible.');
}

function builtinPublicPdfUrl(key: BuiltinInsurerKey): string {
  if (key === 'chubb') return '/pdfs/chubb_informe.pdf';
  if (key === 'pemex') return '/pdfs/pemex_informe.pdf';
  return QUALITAS_TEMPLATE_URL;
}

async function is2026ChubbPdf(bytes: ArrayBuffer | Uint8Array): Promise<boolean> {
  try {
    const fields = await describeAcroFormFields(bytes);
    return fields.some((d) => d.name === 'Ocupacion');
  } catch {
    return false;
  }
}

function hasChubb2026TemplateField(fields: Array<{ id: string; label?: string }>): boolean {
  return fields.some(
    (f) =>
      f.id === 'Apellidos_Paciente' ||
      f.label === 'Apellidos_Paciente' ||
      f.id === 'Ocupacion' ||
      f.label === 'Ocupacion',
  );
}

export interface GenerateInsurerAutofillArgs {
  patient: Patient;
  nota?: NotaMedicaNom004 | null;
  profile?: UserProfile | null;
  insurer?: InsurerConfig;
  insurerName?: string | null;
  activeFormat?: FormatTemplate;
  templates?: InsuranceTemplate[];
  requestedTemplate?: InsuranceTemplate | null;
  signatureDataUrl?: string | null;
  builtinKeyHint?: BuiltinInsurerKey | null;
}

export interface GeneratedInsurerPdfResult {
  bytes: Uint8Array;
  insurerLabel: string;
  filename: string;
  sourceKind: AutofillSourceKind;
}

export async function generateInsurerAutofillPdf(
  args: GenerateInsurerAutofillArgs,
): Promise<GeneratedInsurerPdfResult> {
  const {
    patient,
    nota,
    profile,
    insurer,
    insurerName,
    activeFormat,
    templates = [],
    requestedTemplate,
    signatureDataUrl,
    builtinKeyHint,
  } = args;

  const effectiveNota = nota ?? patient.historiaClinicaNom004;
  const effectivePatient: Patient =
    nota && nota !== patient.historiaClinicaNom004
      ? { ...patient, historiaClinicaNom004: nota }
      : patient;

  const insurerLabel = (insurer?.nombre || insurerName || requestedTemplate?.name || 'Aseguradora').trim();
  const builtinKey =
    builtinKeyHint ?? detectBuiltinInsurerKey(insurer?.id ?? insurer?.nombre ?? insurerName);

  let filledBytes: Uint8Array | null = null;
  let sourceKind: AutofillSourceKind = 'none';

  // 1) Plantilla dinámica PDF solicitada explícitamente
  if (requestedTemplate?.kind === 'pdf' && (requestedTemplate.pdfUrl || requestedTemplate.pdfStoragePath)) {
    const reqBuiltin = detectBuiltinInsurerKey(requestedTemplate.insurerKey) ?? builtinKey;
    let raw = await fetchInsurerPdfBytes({
      storagePath: requestedTemplate.pdfStoragePath,
      url: requestedTemplate.pdfUrl,
    });
    if (reqBuiltin === 'chubb' && !(await is2026ChubbPdf(raw))) {
      raw = await fetchInsurerPdfBytes({ url: builtinPublicPdfUrl('chubb') });
    }
    const skipStaleChubbTpl =
      reqBuiltin === 'chubb' && !hasChubb2026TemplateField(requestedTemplate.fields);
    if (!skipStaleChubbTpl) {
      try {
        filledBytes = (
          await fillDynamicPdfTemplateBytes(raw, requestedTemplate, effectivePatient, profile, effectiveNota)
        ).bytes;
        sourceKind = 'dynamic_pdf';
      } catch (err) {
        if (!reqBuiltin) throw err;
      }
    }
    if (!filledBytes && reqBuiltin) {
      // Si es una plantilla base (ej. qualitas_informe / chubb_informe) con esquema sheetFields(),
      // aplicar versión publicada o el mapa oficial integrado sin perder campos.
      const pub = await loadPublishedFormatForInsurer(reqBuiltin, insurerLabel);
      const usePub = Boolean(
        pub && (reqBuiltin !== 'chubb' || pub.fields.some((f) => f.pdfField === 'Apellidos_Paciente')),
      );
      if (usePub && pub) {
        filledBytes = (
          await fillFieldsForPatient(raw, pub.fields, effectivePatient, profile, effectiveNota)
        ).bytes;
        sourceKind = 'engine';
      } else {
        filledBytes = await fillBuiltinInsurerPdf(
          reqBuiltin,
          raw,
          effectivePatient,
          profile,
          effectiveNota,
        );
        sourceKind = 'builtin';
      }
    }
  }

  const activeFormatAssigned = (activeFormat?.fieldMap || []).some((b) => Boolean(b.hcKey));
  const staleActiveChubbMap = Boolean(
    builtinKey === 'chubb' &&
    activeFormatAssigned &&
    !activeFormat?.fieldMap?.some((b) => b.pdfField === 'Apellidos_Paciente'),
  );
  const preferExplicitActiveFormatMap = Boolean(
    activeFormat &&
    (activeFormat.pdfUrl || activeFormat.pdfStoragePath) &&
    activeFormatAssigned &&
    !staleActiveChubbMap &&
    slugInsurerKey(activeFormat.nombre) !== 'informe-medico' &&
    activeFormat.id !== 'fmt_chubb',
  );

  // 2) Versión publicada del motor (insurers/{id}/formats/.../versions)
  if (!filledBytes && !preferExplicitActiveFormatMap) {
    const published = await loadPublishedFormatForInsurer(
      insurer?.id ?? requestedTemplate?.insurerKey,
      insurerLabel,
    );
    const staleChubbPublished = Boolean(
      builtinKey === 'chubb' &&
      published &&
      !published.fields.some((f) => f.pdfField === 'Apellidos_Paciente'),
    );
    if (published && !staleChubbPublished) {
      const candidateFmt =
        (activeFormat && (activeFormat.pdfUrl || activeFormat.pdfStoragePath) ? activeFormat : undefined) ??
        (insurer?.formatos || []).find((f) => f.pdfUrl || f.pdfStoragePath);
      const rawUrl =
        candidateFmt?.pdfUrl || (builtinKey ? builtinPublicPdfUrl(builtinKey) : undefined);
      const rawStorage = published.storagePath || candidateFmt?.pdfStoragePath;
      if (rawStorage || rawUrl) {
        try {
          let tplBytes = await fetchInsurerPdfBytes({ storagePath: rawStorage, url: rawUrl });
          if (builtinKey === 'chubb' && !(await is2026ChubbPdf(tplBytes))) {
            tplBytes = await fetchInsurerPdfBytes({ url: builtinPublicPdfUrl('chubb') });
          }
          filledBytes = (
            await fillFieldsForPatient(tplBytes, published.fields, effectivePatient, profile, effectiveNota)
          ).bytes;
          sourceKind = 'engine';
        } catch (err) {
          console.warn('[insurer-autofill] versión publicada no utilizable; se intenta respaldo', err);
        }
      }
    }
  }

  // 3) Formato subido en Aseguradoras (con fieldMap o AcroForm mapeable)
  if (!filledBytes && insurer?.formatos?.length) {
    const chosenFmt =
      (activeFormat && (activeFormat.pdfUrl || activeFormat.pdfStoragePath) ? activeFormat : undefined) ??
      insurer.formatos.find((f) => (f.pdfUrl || f.pdfStoragePath) && (f.fieldMap || []).some((b) => Boolean(b.hcKey))) ??
      insurer.formatos.find((f) => f.pdfUrl || f.pdfStoragePath);

    if (chosenFmt) {
      const raw = await fetchInsurerPdfBytes({
        storagePath: chosenFmt.pdfStoragePath,
        url: chosenFmt.pdfUrl,
      });
      const skipLegacyChubbUpload = builtinKey === 'chubb' && !(await is2026ChubbPdf(raw));
      if (!skipLegacyChubbUpload) {
        const assignedBindings = (chosenFmt.fieldMap || []).filter((b) => Boolean(b.hcKey));
        const staleChubbMap = Boolean(
          builtinKey === 'chubb' &&
          assignedBindings.length > 0 &&
          !assignedBindings.some((b) => b.pdfField === 'Apellidos_Paciente'),
        );
        if (assignedBindings.length > 0 && !staleChubbMap) {
          filledBytes = await fillLegacyBindings(
            raw,
            assignedBindings as PdfFieldBinding[],
            effectivePatient,
            profile,
            effectiveNota,
          );
          sourceKind = 'mapped_pdf';
        } else {
          const matchingPdfTpl = findMatchingTemplatesForInsurer(insurer, insurerLabel, templates).find(
            (t) =>
              t.kind === 'pdf' &&
              t.fields.some((fld) => fld.mappedHcField || fld.defaultValue) &&
              (builtinKey !== 'chubb' || hasChubb2026TemplateField(t.fields)),
          );
          const acro = await describeAcroFormFields(raw);
          const usable = acro.filter((d) => d.kind !== 'other');
          if (!usable.length) {
            if (matchingPdfTpl) {
              filledBytes = (
                await fillDynamicPdfTemplateBytes(raw, matchingPdfTpl, effectivePatient, profile, effectiveNota)
              ).bytes;
              sourceKind = 'dynamic_pdf';
            } else {
              // PDF plano: estampar datos clínicos canónicos del paciente
              const basicBindings: PdfFieldBinding[] = [
                { pdfField: 'nombre', hcKey: 'nombre', x: 72, y: 700 },
                { pdfField: 'edad', hcKey: 'edad', x: 450, y: 700 },
                { pdfField: 'diagnostico', hcKey: 'diagnostico', x: 72, y: 550 },
              ];
              filledBytes = await fillMappedPdf(raw, effectivePatient, profile, basicBindings);
              sourceKind = 'mapped_pdf';
            }
          } else {
            const explicitFromTpl = matchingPdfTpl
              ? buildFormatFieldsFromTemplate(matchingPdfTpl.fields, usable).fields
              : [];
            if (explicitFromTpl.length > 0 && matchingPdfTpl) {
              filledBytes = (
                await fillDynamicPdfTemplateBytes(raw, matchingPdfTpl, effectivePatient, profile, effectiveNota)
              ).bytes;
              sourceKind = 'dynamic_pdf';
            } else {
              const suggested = buildSuggestedAcroFormFields(usable, undefined, 0.55);
              if (suggested.length > 0) {
                filledBytes = (
                  await fillFieldsForPatient(raw, suggested, effectivePatient, profile, effectiveNota)
                ).bytes;
                sourceKind = 'acroform_pdf';
              } else if (!builtinKey) {
                throw new Error(
                  `El PDF «${chosenFmt.nombre}» de ${insurerLabel} tiene ${usable.length} recuadro(s), pero todavía no se han asignado a la historia clínica. Abra Aseguradoras > «Campos y HC» para mapear sus campos.`,
                );
              }
            }
          }
        }
      }
    }
  }

  // 4) Plantilla dinámica PDF coincidente por aseguradora (omitir semillas genéricas sheetFields en integradas)
  if (!filledBytes) {
    const matchingPdfTpl = findMatchingTemplatesForInsurer(insurer, insurerLabel, templates).find((t) => {
      if (t.kind !== 'pdf' || !(t.pdfUrl || t.pdfStoragePath)) return false;
      if (
        builtinKey &&
        (t.id === 'qualitas_informe' || t.id === 'chubb_informe') &&
        t.fields.every((fld) => !/^Text\d+/i.test(fld.id))
      ) {
        return false;
      }
      if (builtinKey === 'chubb' && !hasChubb2026TemplateField(t.fields)) {
        return false;
      }
      return true;
    });
    if (matchingPdfTpl) {
      const raw = await fetchInsurerPdfBytes({
        storagePath: matchingPdfTpl.pdfStoragePath,
        url: matchingPdfTpl.pdfUrl,
      });
      const skipLegacyChubbTpl = builtinKey === 'chubb' && !(await is2026ChubbPdf(raw));
      if (!skipLegacyChubbTpl) {
        try {
          filledBytes = (
            await fillDynamicPdfTemplateBytes(raw, matchingPdfTpl, effectivePatient, profile, effectiveNota)
          ).bytes;
          sourceKind = 'dynamic_pdf';
        } catch (err) {
          if (!builtinKey) throw err;
        }
      }
    }
  }

  // 5) Plantilla oficial integrada (Quálitas, CHUBB, PEMEX/AMHI)
  if (!filledBytes && builtinKey) {
    const raw = await fetchInsurerPdfBytes({ url: builtinPublicPdfUrl(builtinKey) });
    filledBytes = await fillBuiltinInsurerPdf(
      builtinKey,
      raw,
      effectivePatient,
      profile,
      effectiveNota,
    );
    sourceKind = 'builtin';
  }

  if (!filledBytes) {
    throw new Error(
      `No hay una plantilla PDF o mapeo configurado todavía para «${insurerLabel}». Suba el formato en Aseguradoras y asigne los campos a llenar.`,
    );
  }

  const finalBytes = await stampSignatureOnPdfBytes(filledBytes, signatureDataUrl);
  const safeInsurer = insurerLabel.replace(/[^a-zA-Z0-9\u00C0-\u024F_-]+/g, '_').replace(/^_|_$/g, '') || 'Aseguradora';
  const safePatient = (effectivePatient.nombre || 'Paciente').trim();
  const filename = `${safePatient} - Informe_${safeInsurer}.pdf`;

  try {
    void logClinicalEvent(
      'export_pdf',
      'aseguradoras',
      effectivePatient.id,
      {
        insurer: insurerLabel,
        sourceKind,
        paciente: safePatient,
        firmadaTactil: Boolean(signatureDataUrl),
      },
      profile,
    );
  } catch {
    /* auditoría mejor esfuerzo */
  }

  return {
    bytes: finalBytes,
    insurerLabel,
    filename,
    sourceKind,
  };
}

/**
 * Carga catálogo de aseguradoras y plantillas dinámicas desde Firestore y ejecuta el autollenado
 * universal para el paciente (PDF o hoja hospitalaria mapeada). Devuelve `false` solo si no existe
 * ninguna plantilla, PDF o formato oficial compatible para esa aseguradora.
 */
export async function generateOrOpenUniversalInsurerReport(
  patient: Patient,
  profile?: UserProfile | null,
  nota?: NotaMedicaNom004 | null,
  signatureDataUrl?: string | null,
): Promise<boolean> {
  let insurers: InsurerConfig[] = [];
  let templates: InsuranceTemplate[] = [];

  try {
    const catSnap = await getDoc(doc(db, 'settings', 'hc_aseguradoras_cat'));
    if (catSnap.exists()) {
      const data = catSnap.data();
      if (Array.isArray(data.insurers) && data.insurers.length > 0) {
        insurers = data.insurers as InsurerConfig[];
      } else if (Array.isArray(data.list)) {
        insurers = (data.list as Array<Record<string, unknown>>).map((a) => ({
          id: String(a.id || ''),
          nombre: String(a.alias || a.nombre || ''),
          formatos:
            Array.isArray(a.formatos) && a.formatos.length > 0
              ? (a.formatos as FormatTemplate[])
              : [{ id: `fmt_${String(a.id || '')}`, nombre: 'Informe médico' }],
        }));
      }
    }
  } catch {
    /* continuar con plantillas o integradas */
  }

  try {
    const tplSnap = await getDocs(collection(db, INSURANCE_TEMPLATES_COLLECTION));
    templates = tplSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        name: String(data.name || d.id),
        insurerKey: String(data.insurerKey || 'otra'),
        kind: data.kind === 'pdf' ? 'pdf' : 'sheet',
        fields: Array.isArray(data.fields) ? (data.fields as InsuranceTemplate['fields']) : [],
        pdfUrl: typeof data.pdfUrl === 'string' ? data.pdfUrl : undefined,
        pdfStoragePath: typeof data.pdfStoragePath === 'string' ? data.pdfStoragePath : undefined,
        createdAt: Number(data.createdAt) || Date.now(),
        updatedAt: Number(data.updatedAt) || Date.now(),
        createdBy: typeof data.createdBy === 'string' ? data.createdBy : undefined,
      };
    });
  } catch {
    /* continuar sin plantillas dinámicas */
  }

  const insurer = findInsurerForPatient(patient.aseguradora, insurers);
  const published = await loadPublishedFormatForInsurer(insurer?.id, insurer?.nombre ?? patient.aseguradora);
  const capability = hasInsurerAutofillCapability({
    insurer,
    insurerName: patient.aseguradora,
    templates,
    hasPublishedEngineFormat: Boolean(published),
  });

  if (!capability.capable) return false;

  if (capability.sourceKind === 'dynamic_sheet') {
    const sheetTpl = capability.fillableTemplates.find((t) => t.kind === 'sheet');
    if (sheetTpl) {
      printMappedInsuranceSheet(sheetTpl, patient, profile, nota ?? patient.historiaClinicaNom004);
      return true;
    }
  }

  const res = await generateInsurerAutofillPdf({
    patient,
    nota,
    profile,
    insurer,
    insurerName: patient.aseguradora,
    templates,
    signatureDataUrl,
  });

  openFilePreview({
    blob: new Blob([res.bytes as BlobPart], { type: 'application/pdf' }),
    filename: res.filename,
    title: `Informe aseguradora ${res.insurerLabel} — ${patient.nombre || 'Paciente'}`,
  });
  return true;
}
