import { addActiveAseguradora } from '../constants/catalogs';
import type { FormatTemplate, InsurerConfig } from '../types/settings';

export async function registerNewInsurerInDatabase(nombre: string): Promise<string> {
  const cleanName = nombre.trim();
  if (!cleanName) {
    throw new Error('El nombre de la aseguradora es requerido');
  }

  // Persiste de forma canónica en ache-swift y mediswift-hospital sin fragmentar IDs
  addActiveAseguradora(cleanName);
  return cleanName;
}

export type InsurerFormatAssetKind = 'pdf' | 'docx' | 'hc';

export function createNamedFormat(nombre: string, idFactory: () => string = () => crypto.randomUUID()): FormatTemplate {
  const name = nombre.trim();
  if (!name) {
    throw new Error('El formato requiere un nombre elegido por el administrador');
  }
  return { id: idFactory(), nombre: name };
}

export function addFormatToInsurer(
  insurers: InsurerConfig[],
  insurerId: string,
  nombre: string,
  idFactory?: () => string,
): InsurerConfig[] {
  const format = createNamedFormat(nombre, idFactory);
  return insurers.map((ins) =>
    ins.id !== insurerId ? ins : { ...ins, formatos: [...ins.formatos, format] },
  );
}

export function stripFormatAsset(format: FormatTemplate, kind: InsurerFormatAssetKind): FormatTemplate {
  const next: FormatTemplate = { ...format };
  if (kind === 'pdf') {
    delete next.pdfUrl;
    delete next.pdfFileName;
    delete next.pdfStoragePath;
    delete next.fieldMap;
  } else if (kind === 'docx') {
    delete next.docxUrl;
    delete next.docxFileName;
    delete next.docxStoragePath;
  } else if (kind === 'hc') {
    delete next.hcUrl;
    delete next.hcFileName;
    delete next.hcStoragePath;
  }
  return next;
}

export function removeFormatAssetFromInsurer(
  insurers: InsurerConfig[],
  insurerId: string,
  formatId: string,
  kind: InsurerFormatAssetKind,
): InsurerConfig[] {
  return insurers.map((ins) =>
    ins.id !== insurerId
      ? ins
      : {
          ...ins,
          formatos: ins.formatos.map((f) => (f.id === formatId ? stripFormatAsset(f, kind) : f)),
        },
  );
}

export function removeFormatFromInsurer(
  insurers: InsurerConfig[],
  insurerId: string,
  formatId: string,
): InsurerConfig[] {
  return insurers.map((ins) =>
    ins.id !== insurerId ? ins : { ...ins, formatos: ins.formatos.filter((f) => f.id !== formatId) },
  );
}

export function formatAssetStoragePath(format: FormatTemplate, kind: InsurerFormatAssetKind): string | undefined {
  if (kind === 'pdf') return format.pdfStoragePath;
  if (kind === 'docx') return format.docxStoragePath;
  if (kind === 'hc') return format.hcStoragePath;
  return undefined;
}
