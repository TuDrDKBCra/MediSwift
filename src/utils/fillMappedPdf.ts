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
    if (!b.hcKey) continue;
    let text = resolveHcValue(b.hcKey, patient, profile);
    if (!text) continue;
    text = sanitizeWinAnsi(text);

    // Si tiene coordenadas fijas (PDF plano o estampa directa por coordenadas)
    if (b.x != null && b.y != null) {
      try {
        const pages = doc.getPages();
        const pageIdx = b.pageIndex ?? 0;
        if (pageIdx < pages.length) {
          const page = pages[pageIdx];
          page.drawText(text, {
            x: b.x,
            y: b.y,
            size: b.fontSize || 9,
            maxWidth: b.width || undefined,
          });
          continue;
        }
      } catch (errDraw) {
        console.warn('Error dibujando por coordenadas en PDF:', errDraw);
      }
    }

    if (!b.pdfField) continue;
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
