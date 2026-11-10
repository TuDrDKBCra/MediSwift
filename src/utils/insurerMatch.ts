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
    .trim();
}

export function findInsurerForPatient(
  aseguradora: string | null | undefined,
  insurers: InsurerConfig[],
): InsurerConfig | undefined {
  const key = normalize(aseguradora);
  if (!key || key === 'particular' || key === 'imss' || key === 'issste' || key === 'seguro popular' || key === 'otra') {
    return undefined;
  }

  return insurers.find((ins) => {
    const name = normalize(ins.nombre);
    const id = normalize(ins.id);
    // Una aseguradora sin nombre o sin id no debe coincidir con todo ('abc'.includes('') es true).
    return (
      (!!name && (name === key || name.includes(key) || key.includes(name))) ||
      (!!id && (id === key || key.includes(id)))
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