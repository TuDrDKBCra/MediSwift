import type { FieldKind, FormatField, OnEmpty, TransformSpec } from '../schema.ts';

interface Opts {
  kind?: FieldKind;
  transforms?: TransformSpec[];
  maxLen?: number;
  onEmpty?: OnEmpty;
  note?: string;
  /** Tamaño fijo en pt (evita el autoajuste de pdf-lib, que en casillas altas llega a ~37 pt). */
  fontSize?: number;
}

/** Campo AcroForm ← clave canónica (origen 'default': viene del código, no de una persona). */
export function bind(pdfField: string, key: string, opts: Opts = {}): FormatField {
  return {
    id: pdfField,
    pdfField,
    kind: opts.kind ?? 'text',
    source: { type: 'canonical', key },
    transforms: opts.transforms,
    maxLen: opts.maxLen,
    onEmpty: opts.onEmpty,
    origin: 'default',
    note: opts.note,
    fontSize: opts.fontSize,
  };
}

export const MARK: Opts = { kind: 'mark', onEmpty: 'clear' };
export const DROP_PH: TransformSpec = { op: 'dropPlaceholders' };
