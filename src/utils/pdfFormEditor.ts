import type { PDFDocument, PDFFont, PDFForm, PDFTextField } from 'pdf-lib';
import { suggestFieldMap, type PdfFieldBinding } from './informeHcMap';

export interface InspectedPdfField {
  name: string;
  type: 'text' | 'checkbox' | 'radio' | 'dropdown' | 'other';
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize?: number;
  multiline?: boolean;
  maxLength?: number | null;
}

function fieldTypeName(field: { constructor: { name: string } }): InspectedPdfField['type'] {
  const n = field.constructor.name;
  if (n.includes('Text')) return 'text';
  if (n.includes('Check')) return 'checkbox';
  if (n.includes('Radio')) return 'radio';
  if (n.includes('Dropdown') || n.includes('Option')) return 'dropdown';
  return 'other';
}

export async function loadPdfDoc(bytes: ArrayBuffer | Uint8Array): Promise<PDFDocument> {
  const { PDFDocument } = await import('pdf-lib');
  return PDFDocument.load(bytes, { ignoreEncryption: true });
}

export async function inspectPdfForm(bytes: ArrayBuffer | Uint8Array): Promise<{
  pageCount: number;
  pages: Array<{ width: number; height: number }>;
  fields: InspectedPdfField[];
}> {
  const doc = await loadPdfDoc(bytes);
  const pages = doc.getPages().map((p) => {
    const { width, height } = p.getSize();
    return { width, height };
  });
  const form = doc.getForm();
  const fields: InspectedPdfField[] = [];
  for (const field of form.getFields()) {
    const name = field.getName();
    const type = fieldTypeName(field);
    let page = 0;
    let x = 0;
    let y = 0;
    let width = 120;
    let height = 16;
    let fontSize: number | undefined;
    let multiline = false;
    let maxLength: number | null = null;
    try {
      const widgets = field.acroField.getWidgets();
      const w = widgets[0];
      if (w) {
        const rect = w.getRectangle();
        x = Math.round(rect.x * 10) / 10;
        y = Math.round(rect.y * 10) / 10;
        width = Math.round(rect.width * 10) / 10;
        height = Math.round(rect.height * 10) / 10;
        const pageRef = w.P();
        if (pageRef) {
          const idx = doc.getPages().findIndex((pg) => pg.ref === pageRef);
          if (idx >= 0) page = idx;
        }
      }
    } catch {
      /* widget ausente */
    }
    if (type === 'text') {
      try {
        const tf = field as PDFTextField;
        multiline = tf.isMultiline();
        maxLength = tf.getMaxLength() ?? null;
        const da = tf.acroField.getDefaultAppearance();
        const m = String(da || '').match(/\/Helv\s+(\d+(?:\.\d+)?)\s+Tf/i) || String(da || '').match(/(\d+(?:\.\d+)?)\s+Tf/);
        if (m) fontSize = Number(m[1]);
      } catch {
        /* */
      }
    }
    fields.push({ name, type, page, x, y, width, height, fontSize, multiline, maxLength });
  }
  return { pageCount: pages.length, pages, fields };
}

export async function addTextField(
  bytes: ArrayBuffer | Uint8Array,
  opts: {
    name: string;
    page: number;
    x: number;
    y: number;
    width: number;
    height: number;
    fontSize?: number;
    multiline?: boolean;
  },
): Promise<Uint8Array> {
  const doc = await loadPdfDoc(bytes);
  const { StandardFonts } = await import('pdf-lib');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const form = doc.getForm();
  const page = doc.getPages()[Math.max(0, Math.min(opts.page, doc.getPageCount() - 1))];
  const name = opts.name.trim() || `campo_${Date.now()}`;
  const existing = new Set(form.getFields().map((f) => f.getName()));
  let n = name;
  let i = 2;
  while (existing.has(n)) {
    n = `${name}_${i}`;
    i += 1;
  }
  const field = form.createTextField(n);
  if (opts.multiline || opts.height > 28) field.enableMultiline();
  field.addToPage(page, {
    x: opts.x,
    y: opts.y,
    width: opts.width,
    height: opts.height,
  });
  try {
    field.setFontSize(opts.fontSize || 9);
  } catch {
    /* */
  }
  try {
    form.updateFieldAppearances(font);
  } catch {
    /* */
  }
  return doc.save();
}

export async function removePdfField(bytes: ArrayBuffer | Uint8Array, fieldName: string): Promise<Uint8Array> {
  const doc = await loadPdfDoc(bytes);
  const form = doc.getForm();
  try {
    const field = form.getField(fieldName);
    form.removeField(field);
  } catch {
    /* no existe */
  }
  return doc.save();
}

export async function resizePdfField(
  bytes: ArrayBuffer | Uint8Array,
  fieldName: string,
  rect: { x?: number; y?: number; width?: number; height?: number; fontSize?: number; page?: number },
): Promise<Uint8Array> {
  const doc = await loadPdfDoc(bytes);
  const form = doc.getForm();
  const field = form.getField(fieldName);
  const widgets = field.acroField.getWidgets();
  const w = widgets[0];
  if (w) {
    const cur = w.getRectangle();
    w.setRectangle({
      x: rect.x ?? cur.x,
      y: rect.y ?? cur.y,
      width: rect.width ?? cur.width,
      height: rect.height ?? cur.height,
    });
  }
  if (rect.fontSize && field.constructor.name.includes('Text')) {
    try {
      (field as PDFTextField).setFontSize(rect.fontSize);
    } catch {
      /* */
    }
  }
  try {
    const { StandardFonts } = await import('pdf-lib');
    const font = await doc.embedFont(StandardFonts.Helvetica);
    form.updateFieldAppearances(font);
  } catch {
    /* */
  }
  return doc.save();
}

export async function setPdfFieldFontSize(
  bytes: ArrayBuffer | Uint8Array,
  fieldName: string,
  fontSize: number,
): Promise<Uint8Array> {
  return resizePdfField(bytes, fieldName, { fontSize });
}

/** Campos estándar de informe médico si la plantilla no tiene AcroForm. */
export const DEFAULT_INFORME_LAYOUT: Array<{
  name: string;
  hcHint: string;
  x: number;
  y: number;
  width: number;
  height: number;
  multiline?: boolean;
  fontSize?: number;
}> = [
  { name: 'paciente_nombre', hcHint: 'nombre', x: 72, y: 700, width: 468, height: 18, fontSize: 10 },
  { name: 'motivo', hcHint: 'motivoConsulta', x: 72, y: 640, width: 468, height: 36, multiline: true, fontSize: 9 },
  { name: 'padecimiento', hcHint: 'padecimientoActual', x: 72, y: 520, width: 468, height: 100, multiline: true, fontSize: 9 },
  { name: 'diagnostico', hcHint: 'diagnosticoCie', x: 72, y: 400, width: 468, height: 48, multiline: true, fontSize: 9 },
  { name: 'tratamiento', hcHint: 'tratamientoPlan', x: 72, y: 300, width: 468, height: 72, multiline: true, fontSize: 9 },
  { name: 'cie10', hcHint: 'codigoCie10', x: 72, y: 250, width: 180, height: 16, fontSize: 9 },
  { name: 'medico', hcHint: 'medicoNombre', x: 72, y: 120, width: 260, height: 16, fontSize: 9 },
  { name: 'lugar_fecha', hcHint: 'lugarFecha', x: 350, y: 120, width: 190, height: 16, fontSize: 9 },
];

export async function addDefaultInformeFields(bytes: ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  let current: ArrayBuffer | Uint8Array = bytes;
  for (const f of DEFAULT_INFORME_LAYOUT) {
    current = await addTextField(current, {
      name: f.name,
      page: 0,
      x: f.x,
      y: f.y,
      width: f.width,
      height: f.height,
      fontSize: f.fontSize,
      multiline: f.multiline,
    });
  }
  return current instanceof Uint8Array ? current : new Uint8Array(current);
}

export function bindingsFromInspection(fields: InspectedPdfField[]): PdfFieldBinding[] {
  return suggestFieldMap(fields.map((f) => f.name));
}

export async function embedHelvetica(doc: PDFDocument): Promise<PDFFont> {
  const { StandardFonts } = await import('pdf-lib');
  return doc.embedFont(StandardFonts.Helvetica);
}

export function getForm(doc: PDFDocument): PDFForm {
  return doc.getForm();
}
