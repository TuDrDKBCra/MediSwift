import type { Med } from '../types';

export { slugify, medDocId } from './pharmacyId.ts';

function excelDate(serial: unknown): string | undefined {
  if (serial == null || serial === '') return undefined;
  if (typeof serial === 'string') {
    const t = serial.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
    const d = new Date(t);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    return undefined;
  }
  if (typeof serial !== 'number') return undefined;
  const utc = (serial - 25569) * 86400 * 1000;
  return new Date(utc).toISOString().slice(0, 10);
}

function cell(row: unknown[], index: number): string {
  return String(row[index] ?? '').trim();
}

function findHeaderRow(rows: unknown[][]): number {
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const r = rows[i] ?? [];
    const joined = r.map((c) => String(c ?? '').toLowerCase().trim());
    if (joined.some((c) => c === 'código' || c === 'codigo' || c === 'código atc' || c === 'codigo atc')) {
      return i;
    }
  }
  return -1;
}

function mapColumns(headerRow: unknown[]): Record<string, number> {
  const map: Record<string, number> = {};
  headerRow.forEach((h, i) => {
    const key = String(h ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
    if (!key) return;
    if (key.includes('codigo') || key === 'atc') map.codigo = i;
    else if (key.includes('nombre') || key.includes('medicamento') || key.includes('producto')) map.nombre = i;
    else if (key.includes('categ')) map.categoria = i;
    else if (key.includes('present')) map.presentacion = i;
    else if (key === 'lote') map.lote = i;
    else if (key.includes('caduc')) map.fechaCaducidad = i;
    else if (key === 'stock' || key.includes('existencia') || key.includes('cantidad')) map.stock = i;
    else if (key.includes('unidad') || key === 'uds') map.unidad = i;
    else if (key.includes('dias rest') || key.includes('diasrest')) map.diasRestantes = i;
    else if (key.includes('semaforo') || key.includes('estado')) map.estadoSemaforo = i;
    else if (key.includes('minimo') || key.includes('stock min')) map.stockMinimo = i;
    else if (key.includes('alerta')) map.alertaStock = i;
    else if (key.includes('ubic')) map.ubicacion = i;
    else if (key.includes('control')) map.esControlado = i;
    else if (key.includes('observ')) map.observaciones = i;
  });
  return map;
}

export interface PharmacyImportReport {
  meds: Omit<Med, 'id'>[];
  warnings: string[];
  detectedHeaders: string[];
}

/**
 * Importa inventario desde Excel y devuelve reporte detallado de encabezados y advertencias por fila.
 */
export async function parsePharmacyExcelWithReport(buffer: ArrayBuffer): Promise<PharmacyImportReport> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase().includes('inventario')) ??
    wb.SheetNames.find((n) => n.toLowerCase().includes('stock')) ??
    wb.SheetNames[0];
  if (!sheetName) throw new Error('El archivo Excel no tiene hojas.');

  const sheet = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: true }) as unknown[][];
  if (!rows.length) throw new Error('La hoja está vacía.');

  const headerIdx = findHeaderRow(rows);
  if (headerIdx < 0) {
    throw new Error(
      'No se encontró la fila de encabezados con "Código". Use la plantilla Plantilla_Inventario_Farmacia_MediSwift.xlsx',
    );
  }

  const col = mapColumns(rows[headerIdx]);
  const detectedHeaders = Object.keys(col);
  const warnings: string[] = [];

  if (col.codigo == null) {
    warnings.push('No se detectó columna "Código" explícita; usando columna B por defecto.');
    col.codigo = 1;
  }
  if (col.nombre == null) {
    warnings.push('No se detectó columna "Nombre / Medicamento" explícita; usando columna C por defecto.');
    col.nombre = 2;
  }
  if (col.stock == null) {
    warnings.push('No se detectó columna "Stock / Existencia" explícita; usando columna H por defecto.');
    col.stock = 7;
  }
  if (col.categoria == null) col.categoria = 3;
  if (col.presentacion == null) col.presentacion = 4;
  if (col.lote == null) col.lote = 5;
  if (col.fechaCaducidad == null) col.fechaCaducidad = 6;
  if (col.unidad == null) col.unidad = 8;
  if (col.diasRestantes == null) col.diasRestantes = 11;
  if (col.estadoSemaforo == null) col.estadoSemaforo = 12;
  if (col.stockMinimo == null) col.stockMinimo = 13;
  if (col.alertaStock == null) col.alertaStock = 14;
  if (col.ubicacion == null) col.ubicacion = 15;
  if (col.esControlado == null) col.esControlado = 16;
  if (col.observaciones == null) col.observaciones = 20;

  const meds: Omit<Med, 'id'>[] = [];

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.every((c) => String(c ?? '').trim() === '')) continue;

    const codigo = cell(r, col.codigo);
    const nombre = cell(r, col.nombre);
    if (!codigo && !nombre) continue;
    if (!codigo || !nombre) {
      warnings.push(`Fila ${i + 1}: falta código o nombre (omitida).`);
      continue;
    }

    const stockRaw = r[col.stock];
    const stock = Number(stockRaw);
    if (stockRaw !== '' && stockRaw != null && !Number.isFinite(stock)) {
      warnings.push(`Fila ${i + 1} (${codigo}): stock no numérico, se usó 0.`);
    }

    const controlado = cell(r, col.esControlado).toLowerCase();
    meds.push({
      codigo,
      codigoAtc: codigo,
      nombre,
      categoria: cell(r, col.categoria) || 'General',
      presentacion: cell(r, col.presentacion) || 'Sin presentación',
      lote: cell(r, col.lote) || undefined,
      fechaCaducidad: excelDate(r[col.fechaCaducidad]),
      stock: Number.isFinite(stock) ? Math.max(0, Math.floor(stock)) : 0,
      unidad: cell(r, col.unidad) || 'uds',
      diasRestantes: Number(r[col.diasRestantes]) || undefined,
      estadoSemaforo: cell(r, col.estadoSemaforo) || undefined,
      stockMinimo: Number(r[col.stockMinimo]) || 10,
      alertaStock: cell(r, col.alertaStock) || undefined,
      ubicacion: cell(r, col.ubicacion) || undefined,
      esControlado: ['si', 'sí', 'yes', 'true', '1', 'x'].includes(controlado),
      observaciones: cell(r, col.observaciones) || undefined,
      updatedAt: new Date().toISOString(),
    });
  }

  if (!meds.length) {
    throw new Error(
      'No se importó ningún medicamento. Verifique la plantilla (hoja Inventario_Stock, columnas Código y Nombre).' +
        (warnings.length ? ` Detalles: ${warnings.slice(0, 3).join(' ')}` : ''),
    );
  }

  if (warnings.length) {
    console.warn('Avisos importación farmacia:', warnings);
  }

  return { meds, warnings, detectedHeaders };
}

/**
 * Importa inventario desde Excel.
 * Acepta plantilla MediSwift (hoja Inventario_Stock) o la primera hoja con encabezado Código.
 */
export async function parsePharmacyExcel(buffer: ArrayBuffer): Promise<Omit<Med, 'id'>[]> {
  const report = await parsePharmacyExcelWithReport(buffer);
  return report.meds;
}

