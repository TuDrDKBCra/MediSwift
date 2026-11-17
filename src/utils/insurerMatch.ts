import type { FormatTemplate, InsurerConfig } from '../types/settings';

export type TemplateContext = 'informe' | 'historial' | 'any';

const INFORME_KEYWORDS = ['informe', 'report', 'claim', 'médico', 'medico', 'siniestro'];
const HISTORIAL_KEYWORDS = ['historial', 'expediente', 'clínico', 'clinico', 'alta', 'autorización', 'autorizacion'];

/** Tolera datos incompletos del paciente o de la aseguradora (undefined, null, números): devuelve '' en vez de lanzar. */
function normalize(text?: string | null): string {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_/-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findInsurerForPatient(
  aseguradora: string | null | undefined,
  insurers: InsurerConfig[],
): InsurerConfig | undefined {
  const raw = String(aseguradora ?? '').trim();
  const key = normalize(raw);
  if (!key || key === 'particular' || key === 'imss' || key === 'issste' || key === 'seguro popular' || key === 'otra') {
    return undefined;
  }

  // 1. Coincidencia exacta por id o nombre normalizado (evita mezclar CHUBB vs CHUBB_SIAM)
  const exact = insurers.find((ins) => {
    const name = normalize(ins.nombre);
    const id = normalize(ins.id);
    return ins.id === raw || (!!id && id === key) || (!!name && name === key);
  });
  if (exact) return exact;

  // 2. Equivalencia por prefijo/alias conocido (PEMEX / PEMEX_AMHI / CHUBB/SIAM)
  if (key.includes('pemex') || key.includes('amhi')) {
    const pemexMatch = insurers.find((ins) => {
      const combined = `${normalize(ins.id)} ${normalize(ins.nombre)}`;
      return combined.includes('pemex') || combined.includes('amhi');
    });
    if (pemexMatch) return pemexMatch;
  }
  if (key.includes('siam')) {
    const siamMatch = insurers.find((ins) => `${normalize(ins.id)} ${normalize(ins.nombre)}`.includes('siam'));
    if (siamMatch) return siamMatch;
  }

  // 3. Substring ordenado: coincidencias más específicas primero
  return [...insurers]
    .sort((a, b) => normalize(b.nombre).length - normalize(a.nombre).length)
    .find((ins) => {
      const name = normalize(ins.nombre);
      const id = normalize(ins.id);
      return (
        (!!name && (name.includes(key) || key.includes(name))) ||
        (!!id && key.includes(id))
      );
    });
}

export function formatsWithPdf(formatos: FormatTemplate[]): FormatTemplate[] {
  return formatos.filter((f) => Boolean(f.pdfUrl || f.pdfStoragePath));
}

export function pickPreferredFormat(formatos: FormatTemplate[], context: TemplateContext): FormatTemplate | undefined {
  const withPdf = formatsWithPdf(formatos);
  if (withPdf.length === 0) return undefined;

  const keywords =
    context === 'informe' ? INFORME_KEYWORDS : context === 'historial' ? HISTORIAL_KEYWORDS : [];

  if (keywords.length) {
    const match = withPdf.find((f) => {
      const name = normalize(f.nombre);
      return keywords.some((k) => name.includes(normalize(k)));
    });
    if (match) return match;
  }

  return withPdf[0];
}