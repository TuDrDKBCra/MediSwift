import { PDFCheckBox, PDFDocument, PDFTextField } from 'pdf-lib';
import { isFieldEnabled, type CanonicalContext, type FormatField } from '../schema.ts';
import { resolveField } from '../resolve.ts';
import { isMarkOn, sanitizeWinAnsi } from '../transforms.ts';

export interface FillReport {
  filled: Array<{ pdfField: string; value: string }>;
  cleared: string[];
  skippedEmpty: string[];
  missingFields: string[];
  truncated: string[];
  /** Claves en standby/desconocidas usadas por algún campo (resultaron vacías). */
  inactiveKeys: string[];
  /** Casillas que el usuario desactivó (enabled=false): no se tocaron. */
  disabled: string[];
}

export interface FillResult {
  bytes: Uint8Array;
  report: FillReport;
}

function emptyReport(): FillReport {
  return { filled: [], cleared: [], skippedEmpty: [], missingFields: [], truncated: [], inactiveKeys: [], disabled: [] };
}

/**
 * Llena un PDF AcroForm. Reglas:
 *  - valor vacío + onEmpty 'keep' (defecto): se respeta lo prellenado de la plantilla.
 *  - valor vacío + onEmpty 'clear': se limpia (útil para fechas/casillas de muestra de la plantilla).
 *  - casillas (kind 'mark'/'checkbox'): 'X' enciende; cualquier otro valor no vacío ('NO') apaga.
 *  - se recorta a maxLength del PDF y a maxLen del campo; nunca lanza por campos ausentes.
 */
export async function fillAcroForm(
  pdfBytes: ArrayBuffer | Uint8Array,
  fields: FormatField[],
  ctx: CanonicalContext,
): Promise<FillResult> {
  const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const form = doc.getForm();
  const report = emptyReport();

  for (const f of fields) {
    if (!f.pdfField) continue;
    if (!isFieldEnabled(f)) {
      report.disabled.push(f.pdfField);
      continue;
    }
    const resolved = resolveField(f, ctx);
    if (resolved.inactiveKey && !report.inactiveKeys.includes(resolved.inactiveKey)) {
      report.inactiveKeys.push(resolved.inactiveKey);
    }
    let value = sanitizeWinAnsi(resolved.value);
    const pdfField = form.getFieldMaybe(f.pdfField);
    if (!pdfField) {
      report.missingFields.push(f.pdfField);
      continue;
    }
    const isMark = f.kind === 'mark' || f.kind === 'checkbox';
    const empty = !value.trim();
    const onEmpty = f.onEmpty ?? 'keep';

    if (pdfField instanceof PDFCheckBox) {
      if (empty) {
        if (onEmpty === 'clear') {
          pdfField.uncheck();
          report.cleared.push(f.pdfField);
        } else report.skippedEmpty.push(f.pdfField);
        continue;
      }
      if (isMarkOn(value)) pdfField.check();
      else pdfField.uncheck();
      report.filled.push({ pdfField: f.pdfField, value: isMarkOn(value) ? 'X' : '' });
      continue;
    }

    if (pdfField instanceof PDFTextField) {
      if (empty) {
        if (onEmpty === 'clear') {
          pdfField.setText('');
          report.cleared.push(f.pdfField);
        } else report.skippedEmpty.push(f.pdfField);
        continue;
      }
      if (isMark) value = isMarkOn(value) ? 'X' : '';
      const max = pdfField.getMaxLength();
      const cap = Math.min(max && max > 0 ? max : Infinity, f.maxLen && f.maxLen > 0 ? f.maxLen : Infinity);
      if (Number.isFinite(cap) && value.length > cap) {
        value = value.slice(0, cap);
        report.truncated.push(f.pdfField);
      }
      if (f.fontSize) {
        try {
          pdfField.setFontSize(f.fontSize);
        } catch {
          // Casilla sin /DA (p. ej. Chubb «Estudios»): pdf-lib autoajusta y en casillas altas llega a ~37 pt.
          // Se crea un /DA mínimo; pdf-lib lo reescribe con la fuente real al generar la apariencia.
          try {
            pdfField.acroField.setDefaultAppearance(`/Helv ${f.fontSize} Tf 0 g`);
          } catch {
            /* tamaño no aplicable */
          }
        }
      }
      pdfField.setText(value);
      report.filled.push({ pdfField: f.pdfField, value });
      continue;
    }
    report.missingFields.push(f.pdfField);
  }

  try {
    form.updateFieldAppearances();
  } catch {
    /* algunas plantillas no requieren apariencias */
  }
  return { bytes: await doc.save(), report };
}

/**
 * Lista nombre/tipo/maxLen de los campos AcroForm. NUNCA devuelve valores (la IA no ve contenido);
 * solo `hasValue` (booleano) para avisar que la plantilla trae datos y ofrecer vaciarla.
 */
export async function describeAcroFormFields(
  pdfBytes: ArrayBuffer | Uint8Array,
): Promise<Array<{ name: string; kind: 'text' | 'checkbox' | 'other'; maxLen?: number; multiline?: boolean; hasValue: boolean }>> {
  const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  return doc.getForm().getFields().map((fld) => {
    if (fld instanceof PDFTextField) {
      const max = fld.getMaxLength();
      return { name: fld.getName(), kind: 'text' as const, maxLen: max ?? undefined, multiline: fld.isMultiline(), hasValue: Boolean((fld.getText() ?? '').trim()) };
    }
    if (fld instanceof PDFCheckBox) return { name: fld.getName(), kind: 'checkbox' as const, hasValue: fld.isChecked() };
    return { name: fld.getName(), kind: 'other' as const, hasValue: false };
  });
}

/**
 * Vacía todos los valores de un PDF AcroForm (texto y casillas). Se usa al subir una plantilla que
 * trae datos reales o de muestra: el archivo que se guarda en Storage queda en blanco.
 * Devuelve cuántas casillas tenían valor.
 */
export async function stripAcroFormValues(
  pdfBytes: ArrayBuffer | Uint8Array,
): Promise<{ bytes: Uint8Array; cleared: number }> {
  const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  let cleared = 0;
  for (const fld of doc.getForm().getFields()) {
    if (fld instanceof PDFTextField) {
      if ((fld.getText() ?? '').trim()) { fld.setText(''); cleared += 1; }
    } else if (fld instanceof PDFCheckBox) {
      if (fld.isChecked()) { fld.uncheck(); cleared += 1; }
    }
  }
  try { doc.getForm().updateFieldAppearances(); } catch { /* sin apariencias */ }
  return { bytes: await doc.save(), cleared };
}
