import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { NotaMedicaNom004 } from '../types/nom004';
import { fillAcroForm, type FillResult } from '../engine/insurance/fill/acroform';
import { getBuiltinTemplate } from '../engine/insurance/builtin';
import { legacyFieldMapToFields } from '../engine/insurance/migrate';
import type { FormatField } from '../engine/insurance/schema';
import type { PdfFieldBinding } from '../utils/informeHcMap';
import { buildCanonicalContext } from './mediswiftContext';

export async function fillFieldsForPatient(
  pdfBytes: ArrayBuffer | Uint8Array,
  fields: FormatField[],
  patient: Patient,
  profile?: UserProfile | null,
  nota?: NotaMedicaNom004 | null,
): Promise<FillResult> {
  const effectiveNota = nota ?? patient.historiaClinicaNom004;
  const effectivePatient =
    nota && nota !== patient.historiaClinicaNom004
      ? { ...patient, historiaClinicaNom004: nota }
      : patient;
  return fillAcroForm(pdfBytes, fields, buildCanonicalContext(effectivePatient, profile, effectiveNota));
}

/** Llena Quálitas/Chubb/Pemex con el mapa corregido de fábrica del motor (sin Firestore). */
export async function fillBuiltinInsurerPdf(
  insurerId: 'qualitas' | 'chubb' | 'pemex',
  pdfBytes: ArrayBuffer | Uint8Array,
  patient: Patient,
  profile?: UserProfile | null,
  nota?: NotaMedicaNom004 | null,
): Promise<Uint8Array> {
  const tpl = getBuiltinTemplate(insurerId);
  if (!tpl) throw new Error(`Sin plantilla de fábrica para ${insurerId}`);
  const { bytes } = await fillFieldsForPatient(pdfBytes, tpl.fields, patient, profile, nota || patient.historiaClinicaNom004);
  return bytes;
}

/** Compatibilidad: llena con un fieldMap legado (hcKey) a través del motor. */
export async function fillLegacyBindings(
  pdfBytes: ArrayBuffer | Uint8Array,
  bindings: PdfFieldBinding[],
  patient: Patient,
  profile?: UserProfile | null,
  nota?: NotaMedicaNom004 | null,
): Promise<Uint8Array> {
  const { fields } = legacyFieldMapToFields(bindings);
  const { bytes } = await fillFieldsForPatient(pdfBytes, fields, patient, profile, nota);
  return bytes;
}
