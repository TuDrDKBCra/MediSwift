import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { PdfFieldBinding } from './informeHcMap';
import { resolveHcValue } from './informeHcMap';
import { loadPdfDoc } from './pdfFormEditor';
import { finalizeForm, sanitizeWinAnsi } from './pdfFormHelpers';

export async function fillMappedPdf(
  pdfBytes: ArrayBuffer | Uint8Array,
  patient: Patient,
  profile: UserProfile | null | undefined,
  bindings: PdfFieldBinding[],
): Promise<Uint8Array> {
  const doc = await loadPdfDoc(pdfBytes);
  const form = doc.getForm();
  for (const b of bindings) {
    if (!b.pdfField || !b.hcKey) continue;
    let text = resolveHcValue(b.hcKey, patient, profile);
    if (!text) continue;
    text = sanitizeWinAnsi(text);
    try {
      const field = form.getTextField(b.pdfField);
      const max = field.getMaxLength();
      if (max != null && max > 0 && text.length > max) text = text.slice(0, max);
      if (b.fontSize) {
        try {
          field.setFontSize(b.fontSize);
        } catch {
          /* */
        }
      }
      field.setText(text);
    } catch {
      try {
        const box = form.getCheckBox(b.pdfField);
        const on = text === 'X' || text === 'x' || text === 'true' || text === 'Sí';
        if (on) box.check();
        else box.uncheck();
      } catch {
        /* campo ausente */
      }
    }
  }
  finalizeForm(form);
  return doc.save();
}
